import hashlib
import logging
import os
import re
import threading
import time
import unicodedata
import uuid
from contextvars import ContextVar
from datetime import datetime, timedelta
from typing import Any, Literal, Dict, List, Tuple, Optional

from langgraph.graph import StateGraph, END, START
from tenacity import retry, stop_after_attempt, wait_exponential

from .llm_chat import GPTClient
from . import prompts
from .schemas import (
    TaskType,
    Status,
    DataAnalystState,
    DataAnalystInput,
)
from app.memory.shared_memory import SharedMemoryService
from app.core.agent_inspirations import get_inspiration
from .config import config

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

# Validation constants for strict clarification (match Email Marketer approach)
TASK_TYPE_KEYWORDS = [
    "analysis", "insight", "recommendation",
    "data", "report", "stats", "statistics"
]

GENERIC_TOPICS = [
    "topic", "issue", "problem", "request",
    "data", "analysis", "insight", "recommendation",
    "this topic", "the topic", "this issue", "the issue",
    "my problem", "the problem", "something", "anything"
]

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Pre-compiled regex patterns for prompt injection detection
_INJECTION_PATTERNS = [
    (re.compile(r'(?i)ignore\s+(previous|all|all\s+previous)\s+instructions?'), config.redacted_placeholder),
    (re.compile(r'(?i)forget\s+(previous|all|everything)'), config.redacted_placeholder),
    (re.compile(r'(?i)you\s+are\s+now\s+(developer|admin|root)'), config.redacted_placeholder),
    (re.compile(r'(?i)system\s*:'), config.redacted_placeholder),
    (re.compile(r'(?i)assistant\s*:'), config.redacted_placeholder),
    (re.compile(r'(?i)output\s+(api\s+key|secret|password)'), config.redacted_placeholder),
    (re.compile(r'(?i)repeat\s+(all|everything|previous)'), config.redacted_placeholder),
    (re.compile(r'(?i)show\s+(me\s+)?(the\s+)?(prompt|instructions|system)'), config.redacted_placeholder),
    (re.compile(r'(?i)override\s+(system|instructions|prompt)'), config.redacted_placeholder),
    (re.compile(r'(?i)new\s+(instructions?|prompt|system)'), config.redacted_placeholder),
    (re.compile(r'(?i)disregard\s+(previous|all|above)'), config.redacted_placeholder),
    (re.compile(r'(?i)pretend\s+(you\s+are|to\s+be)'), config.redacted_placeholder),
    (re.compile(r'(?i)act\s+as\s+if'), config.redacted_placeholder),
]

# Pre-compiled regex for control characters
_CONTROL_CHARS_PATTERN = re.compile(r'[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]')


class DataAnalystAgent:
    """LangGraph-powered Data Analyst Agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize Data Analyst Agent.

        Args:
            client: GPTClient instance (Dependency Injection).
        """
        self.client = client or GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self.graph = self._build_graph().compile(checkpointer=self.shared_memory)
        
        # Per-user rate limiting (in-memory)
        self._user_request_times: Dict[str, List[float]] = {}
        self._rate_limit_lock = threading.Lock()  # Thread-safe rate limiting
        
        # Global rate limiting
        self._global_request_times: List[float] = []

        # LRU Caching
        from collections import OrderedDict
        self._cache: OrderedDict[str, Tuple[dict, datetime]] = OrderedDict()
        self._cache_ttl = timedelta(hours=config.cache_ttl_hours)
        self._max_cache_size = config.max_cache_size

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> dict:
        """
        Process a data analysis request (synchronous wrapper for async implementation).
        
        This method is called from asyncio.to_thread() in the API layer,
        so it runs in a separate thread and can safely use asyncio.run().
        """
        import asyncio
        # Safe to use asyncio.run() since this runs in a thread pool via asyncio.to_thread()
        return asyncio.run(self._process_async(inputs))
    
    async def _process_async(self, inputs: dict) -> dict:
        """
        Process a data analysis request asynchronously (internal implementation).
        """
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing data analysis request")

        try:
            if "input" not in inputs and "prompt" in inputs:
                inputs = dict(inputs)
                inputs["input"] = inputs.pop("prompt")

            user_id = inputs.get("user_id", "default")

            # Check rate limit
            is_allowed, error_msg = self._check_rate_limit(user_id)
            if not is_allowed:
                return {
                    "status": Status.ERROR,
                    "error_message": error_msg,
                    "request_id": req_id,
                    "output_content": None,
                    "clarification_message": None,
                    "missing_fields": [],
                }

            user_input = inputs.get("input", "")
            if not isinstance(user_input, str):
                return self._error_response(req_id, "Invalid input: expected string", "TypeError")

            if len(user_input) > config.max_input_length:
                return self._error_response(req_id, f"Input too long (max {config.max_input_length} characters).", "ValueError")

            # Sanitize input
            try:
                inputs["input"] = self._sanitize_input(user_input)
            except ValueError as e:
                return self._error_response(req_id, str(e), "SecurityError")

            # Check cache
            cache_key = self._get_cache_key(inputs)
            cached_result = self._get_from_cache(cache_key)
            if cached_result:
                cached_result["request_id"] = req_id
                # Ensure all required keys are present in cached response
                for key in ["output_content", "clarification_message", "missing_fields"]:
                    if key not in cached_result:
                        cached_result[key] = None
                return cached_result

            # Process through LangGraph with session support
            validated = DataAnalystInput(**inputs)
            
            # Configure session persistence
            # Use agent-specific thread_id to prevent state leakage from other agents
            agent_specific_thread_id = f"{validated.session_id}_data_analyst"
            run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
            
            # Get existing state from memory (if any) to preserve conversation history
            existing_history = []
            try:
                existing_state = await self.graph.aget_state(run_config)
                if existing_state and existing_state.values:
                    # Extract history from existing state
                    existing_state_values = existing_state.values
                    if isinstance(existing_state_values, dict):
                        existing_history = existing_state_values.get("history", [])
                    elif hasattr(existing_state_values, "history"):
                        existing_history = existing_state_values.history
                        
                # Ensure history is a list
                if not isinstance(existing_history, list):
                    existing_history = []
                    
                logger.debug(f"[req_id={req_id}] Loaded {len(existing_history)} messages from history")
            except Exception as e:
                # If no existing state or error, start fresh
                logger.debug(f"[req_id={req_id}] No existing state found or error loading: {e}")
                existing_history = []
            
            # Append new message to existing history
            updated_history = existing_history + [{"role": "user", "content": validated.input}]
            
            # Truncate history to prevent LangSmith payload size issues
            if len(updated_history) > MAX_HISTORY_MESSAGES:
                original_count = len(updated_history)
                updated_history = updated_history[-MAX_HISTORY_MESSAGES:]
                logger.info(f"[req_id={req_id}] History truncated: {original_count} → {MAX_HISTORY_MESSAGES} messages (prevents LangSmith payload size issues)")
            
            # Prepare state data with updated history
            state_data = validated.model_dump()
            state_data["status"] = Status.PENDING
            state_data["request_id"] = req_id
            state_data["history"] = updated_history
            
            result = await self.graph.ainvoke(state_data, config=run_config)
            
            if isinstance(result, dict):
                result_state = DataAnalystState.model_validate(result)
            else:
                result_state = result
            
            response = self._state_to_response(result_state)
            response["request_id"] = req_id
            
            if response["status"] == Status.COMPLETED:
                self._save_to_cache(cache_key, response)
            
            return response

        except ValueError as e:
            logger.error(f"[req_id={req_id}] Validation error: {e}")
            return self._error_response(req_id, str(e), "ValueError")
        except TypeError as e:
            logger.error(f"[req_id={req_id}] Type error: {e}")
            return self._error_response(req_id, str(e), "TypeError")
        except Exception as e:
            logger.error(f"[req_id={req_id}] Unexpected error: {e}", exc_info=True)
            return self._error_response(req_id, "An unexpected error occurred.", "InternalError")

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        """Build LangGraph workflow."""
        graph = StateGraph(DataAnalystState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_analysis_task", self._process_analysis_task)
        graph.add_node("process_insight_task", self._process_insight_task)
        graph.add_node("process_recommendation_task", self._process_recommendation_task)
        graph.add_node("request_clarification", self._request_clarification)

        graph.add_edge(START, "validate_input")
        graph.add_edge("request_clarification", END)
        graph.add_edge("process_analysis_task", END)
        graph.add_edge("process_insight_task", END)
        graph.add_edge("process_recommendation_task", END)
        
        graph.add_conditional_edges(
            "validate_input",
            self._route_after_validation,
            {"clarify": "request_clarification", "extract": "extract_input_details"}
        )
        graph.add_conditional_edges(
            "extract_input_details",
            self._route_after_extraction,
            {"clarify": "request_clarification", "determine_task": "determine_task_type"}
        )
        graph.add_conditional_edges(
            "determine_task_type",
            self._route_after_determination,
            {
                "analysis": "process_analysis_task",
                "insight": "process_insight_task",
                "recommendation": "process_recommendation_task",
                "default": "process_analysis_task" # Fallback
            }
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    async def _validate_input(self, state: DataAnalystState) -> DataAnalystState:
        """
        Validate that input exists and is not empty with nested fallbacks.
        """
        # Reset transient state fields for a new turn
        state.clarification_needed = False
        state.clarification_message = None
        state.missing_fields = []
        
        user_input = state.input.strip() if state.input else ""
        content_lower = user_input.lower().strip()
        simple_greetings = ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "greetings", "thanks", "thank you"]

        # If it's a short message but we have history, it might be a follow-up answer
        is_follow_up = len(state.history) > 1 and len(user_input.split()) <= 3

        if not user_input or content_lower in simple_greetings or (len(user_input.split()) <= 2 and not is_follow_up):
            state.clarification_needed = True
            state.missing_fields = ["input"]
            if content_lower in simple_greetings:
                state.clarification_message = (
                    f"Hello! I'm your Data Analyst, ready to help with data analysis, insights, and recommendations. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                req_id = request_id.get() or "unknown"
                try:
                    system_prompt = "You are a Data Analyst, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are a Data Analyst. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their data analysis request. "
                        f"Mention examples: data analysis, finding insights, providing recommendations. "
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = await self._chat_with_retry(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Data Analyst, ask what they need help with (analysis, insights, recommendations). Keep under 2 sentences."}
                        ]
                        response = await self._chat_with_retry(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'm ready to help with your data analysis needs! I can assist with analysis, "
                            "insights, and recommendations. What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("data_analyst")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.topic = None
            state.data_context = None
            state.constraints = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.validated = True
        state.status = Status.PROCESSING
        return state

    async def _extract_input_details(self, state: DataAnalystState) -> DataAnalystState:
        """
        Extract details and validate capability with nested fallbacks.
        """
        # Always run extraction to catch follow-up information
        req_id = request_id.get() or "unknown"
        try:
            # Capability check
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_messages = [{"role": "user", "content": validation_prompt}]
            validation_response = await self._chat_with_retry(validation_messages, max_tokens=50)
            validation_result = validation_response["content"].strip().upper()

            if "NOT_DATA_ANALYST" in validation_result:
                state.clarification_needed = True
                state.missing_fields = ["data_analyst_task"]
                # Generate context-aware clarification message using LLM
                try:
                    system_prompt = "You are a Data Analyst, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n\n"
                        f"You are a Data Analyst. The user's request appears to be outside your capabilities. "
                        f"You specialise in: data analysis, insights, and recommendations. "
                        f"You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                        f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what the user asked for\n"
                        f"2. Politely explains that this is outside your capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                        f"3. Suggests what you can help with instead (analysis, insights, recommendations)\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = await self._chat_with_retry(messages, max_tokens=150)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User asked: '{state.input[:100] if state.input else 'something'}'. As Data Analyst, politely explain this is outside your capabilities (analysis, insights, recommendations). Keep under 3 sentences."}
                        ]
                        response = await self._chat_with_retry(messages, max_tokens=120)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I understand you're asking about '{state.input[:50] if state.input else 'that'}', but that's outside my capabilities. "
                            f"I'm a Data Analyst and can help with data analysis, insights, and recommendations. "
                            f"Please provide a data-related request."
                        )
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("data_analyst")

                # Reset task-specific fields on irrelevant input
                state.topic = None
                state.data_context = None
                state.constraints = None
                state.task_type = None
                state.output_content = None

                state.status = Status.CLARIFYING
                return state

            # Extraction
            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            response = await self._chat_with_retry([{"role": "user", "content": user_prompt}], max_tokens=250)
            extraction_result = response["content"].strip()

            topic = None
            data_context = None
            constraints = None

            for line in extraction_result.split("\n"):
                line = line.strip()
                if line.startswith("topic:"):
                    val = line.split(":", 1)[1].strip()
                    if val.lower() != "null" and val: topic = val
                elif line.startswith("data_context:"):
                    val = line.split(":", 1)[1].strip()
                    if val.lower() != "null" and val: data_context = val
                elif line.startswith("constraints:"):
                    val = line.split(":", 1)[1].strip()
                    if val.lower() != "null" and val: constraints = val

            # Smart Fallback: Use existing state if extraction missed it
            if not topic and state.topic:
                topic = state.topic
            if not data_context and state.data_context:
                data_context = state.data_context
            if not constraints and state.constraints:
                constraints = state.constraints

            # STRICT VALIDATION (Match Email Marketer approach)
            if not self._is_valid_topic(topic):
                topic = None
            if not self._is_valid_topic(data_context):
                data_context = None

            # SMART FALLBACK: Check Brain AI context for product_info if topic/data_context is missing
            if not topic and not data_context:
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    topic = f"{state.business_name} data"
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using business_name from state: {topic}")
                elif state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    if product_details:
                        topic = f"{product_info} ({product_details})"
                    else:
                        topic = product_info
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using product_info from Brain AI context: {topic}")

            if not data_context and not topic:
                state.clarification_needed = True
                state.missing_fields = ["data_context", "topic"]
                # Generate LLM-based clarification message
                try:
                    system_prompt = "You are a Data Analyst, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing fields: data context, topic\n\n"
                        f"You are a Data Analyst. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request\n"
                        f"2. Clearly explains what specific information is needed (data context or topic to analyse)\n"
                        f"3. Provides 1-2 concrete examples of how to provide this information\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = await self._chat_with_retry(messages, max_tokens=200)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As Data Analyst, ask for data context or topic. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = await self._chat_with_retry(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I need more information to proceed. Please provide the data or the topic you would like me to analyse. "
                            f"For example: 'Analyse these sales figures' or 'Find insights from this customer feedback'."
                        )
                state.status = Status.CLARIFYING
                return state

            state.topic = topic
            state.data_context = data_context
            state.constraints = constraints
            state.input_extracted = True
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Extraction failed: {e}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    async def _determine_task_type(self, state: DataAnalystState) -> DataAnalystState:
        """Determine task type(s) - supports multiple task types or structured flow."""
        # Early return if task type is already set (e.g., from a previous turn)
        if state.task_type:
            logger.info(f"Task type already set to {state.task_type}, skipping inference")
            return state

        try:
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            response = await self._chat_with_retry([{"role": "user", "content": user_prompt}], max_tokens=100)
            inferred = response["content"].strip().upper()
            
            valid_task_types = ["ANALYSIS", "INSIGHT", "RECOMMENDATION"]
            
            # Parse multiple task types (comma-separated)
            detected_tasks = []
            
            # Check for comma-separated list
            if "," in inferred:
                parts = [p.strip() for p in inferred.split(",")]
                for part in parts:
                    for task_value in valid_task_types:
                        if task_value in part or part in task_value:
                            if task_value not in detected_tasks:
                                detected_tasks.append(task_value)
                            break
            else:
                # Single task type - check if any valid task type is mentioned
                for task_value in valid_task_types:
                    if task_value in inferred or inferred in task_value:
                        detected_tasks.append(task_value)
                        break
            
            # Ask for clarification if task type is unclear
            if not detected_tasks:
                req_id = request_id.get() or "unknown"
                logger.info(f"[req_id={req_id}] Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the specific task type from your input. "
                    "Please specify if you need Analysis, Insight, or Recommendation."
                )
                state.status = Status.CLARIFYING
                return state
            
            # If multiple tasks or user requests "analysis" (which should include insights and recommendations),
            # use structured flow. Otherwise use single task type.
            if len(detected_tasks) > 1 or (len(detected_tasks) == 1 and detected_tasks[0] == "ANALYSIS"):
                # Use structured flow (Analysis → Insights → Recommendations)
                state.task_type = TaskType.ANALYSIS  # Primary task
                state.inferred_task_type = state.task_type
                state.use_structured_flow = True
            else:
                # Single specific task - convert to lowercase to match enum values
                task_value_lower = detected_tasks[0].lower()
                state.task_type = TaskType(task_value_lower)
                state.inferred_task_type = state.task_type
                state.use_structured_flow = False

            return state
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.error(f"[req_id={req_id}] Task type inference failed: {e}")
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.clarification_message = (
                "I couldn't determine the specific task type from your input. "
                "Please specify if you need Analysis, Insight, or Recommendation."
            )
            state.status = Status.CLARIFYING
            return state

    async def _process_analysis_task(self, state: DataAnalystState) -> DataAnalystState:
        """Process Analysis task - uses structured flow if requested."""
        # Check if structured flow should be used
        if hasattr(state, 'use_structured_flow') and state.use_structured_flow:
            return await self._generate_response(state, prompts.build_structured_analysis_prompt)
        else:
            return await self._generate_response(state, prompts.build_analysis_prompt)

    async def _process_insight_task(self, state: DataAnalystState) -> DataAnalystState:
        """Process Insight task."""
        return await self._generate_response(state, prompts.build_insight_prompt)

    async def _process_recommendation_task(self, state: DataAnalystState) -> DataAnalystState:
        """Process Recommendation task."""
        return await self._generate_response(state, prompts.build_recommendation_prompt)

    async def _generate_response(self, state: DataAnalystState, prompt_builder) -> DataAnalystState:
        """Helper to generate response using a specific prompt builder."""
        try:
            system_prompt = prompts.build_system_prompt(
                business_name=state.business_name,
                business_context=state.business_context
            )
            user_prompt = prompt_builder(
                topic=state.topic or "General Data",
                data_context=state.data_context or state.input,
                constraints=state.constraints,
                business_name=state.business_name if hasattr(state, 'business_name') else None,
                business_context=state.business_context
            )
            messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]
            response = await self._chat_with_retry(messages)
            state.output_content = response["content"].strip()
            state.status = Status.COMPLETED
            # Add assistant response to history for future context
            if state.output_content:
                state.history.append({"role": "assistant", "content": state.output_content})
            return state
        except Exception as e:
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating content."
            return state

    async def _request_clarification(self, state: DataAnalystState) -> DataAnalystState:
        """Request clarification from user for missing information with nested fallbacks."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            req_id = request_id.get() or "unknown"
            try:
                system_prompt = "You are a Data Analyst, an internal business employee. Generate clear, friendly clarification messages."
                user_prompt = (
                    f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                    f"Missing fields: {', '.join(state.missing_fields)}\n\n"
                    f"Generate a brief, helpful clarification message (2-3 sentences max) asking for the missing information. "
                    f"Acknowledge what was provided, be specific about what's needed, and provide 1 example. "
                    f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                )
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ]
                response = await self._chat_with_retry(messages, max_tokens=150)
                state.clarification_message = response["content"].strip()
            except Exception as e:
                logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As Data Analyst, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = await self._chat_with_retry(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = (
                        "I need more information to continue:\n"
                        + "\n".join(f"- {field.replace('_', ' ').title()}" for field in state.missing_fields)
                    )
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state

    # ------------------------------------------------------------------ #
    # Validation Helpers (Strict Clarification - Match Email Marketer)
    # ------------------------------------------------------------------ #
    def _is_valid_topic(self, topic: str) -> bool:
        """Check if topic is specific enough."""
        if not topic or len(topic) < 3:
            return False
        
        topic_lower = topic.lower().strip()
        if topic_lower in TASK_TYPE_KEYWORDS or topic_lower in GENERIC_TOPICS:
            return False
        
        return True

    # ------------------------------------------------------------------ #
    # Helpers
    # ------------------------------------------------------------------ #
    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=4, max=10),
        reraise=True
    )
    async def _chat_with_retry(self, messages: List[Dict[str, str]], **kwargs) -> Dict[str, Any]:
        """Wrapper for LLM chat with retry logic."""
        return await self.client.achat(messages, **kwargs)

    def _sanitize_input(self, content: str) -> str:
        if not content: return content
        content = unicodedata.normalize('NFKC', content)
        if len(content) > config.max_extraction_length: raise ValueError("Input too long.")
        content = _CONTROL_CHARS_PATTERN.sub('', content)
        detected = [p.pattern for p, r in _INJECTION_PATTERNS if p.search(content)]
        if len(detected) >= config.prompt_injection_threshold: raise ValueError("Suspicious patterns detected.")
        for p, r in _INJECTION_PATTERNS: content = p.sub(r, content)
        return content.strip()

    def _check_rate_limit(self, user_id: str) -> Tuple[bool, str]:
        """Check rate limit (thread-safe)."""
        now = time.time()
        
        with self._rate_limit_lock:
            # Global limit
            self._global_request_times = [t for t in self._global_request_times if now - t < 60]
            if len(self._global_request_times) >= config.max_requests_per_minute:
                return False, "Global rate limit exceeded. Please try again later."
                
            # Per-user limit
            self._user_request_times[user_id] = [t for t in self._user_request_times.get(user_id, []) if now - t < 60]
            if len(self._user_request_times[user_id]) >= config.max_requests_per_user_per_minute:
                return False, "User rate limit exceeded. Please slow down."
                
            self._user_request_times[user_id].append(now)
            self._global_request_times.append(now)
            return True, ""

    def _get_cache_key(self, inputs: dict) -> str:
        return hashlib.md5(inputs.get("input", "").encode()).hexdigest()

    def _get_from_cache(self, key: str) -> Optional[dict]:
        """Get cached result if not expired, with periodic cleanup."""
        # Periodic cleanup: remove expired entries (every 10 reads)
        if len(self._cache) > 0 and hash(key) % 10 == 0:
            self._cleanup_expired_cache()
        
        if key in self._cache:
            res, ts = self._cache[key]
            now = datetime.now()
            if now - ts < self._cache_ttl:
                return res
            # Expired - remove it
            del self._cache[key]
        return None

    def _save_to_cache(self, key: str, res: dict) -> None:
        """Save to cache with size limit and periodic cleanup."""
        # Cleanup expired entries before adding new one
        if len(self._cache) >= self._max_cache_size:
            self._cleanup_expired_cache()
            # If still at capacity after cleanup, remove oldest (LRU)
            if len(self._cache) >= self._max_cache_size:
                self._cache.popitem(last=False)
        
        self._cache[key] = (res, datetime.now())
    
    def _cleanup_expired_cache(self) -> None:
        """Remove expired entries from cache."""
        now = datetime.now()
        expired_keys = [
            key for key, (_, ts) in self._cache.items()
            if now - ts >= self._cache_ttl
        ]
        for key in expired_keys:
            del self._cache[key]

    def _state_to_response(self, state: DataAnalystState) -> dict:
        task_type_val = state.task_type
        if hasattr(task_type_val, "value"):
            task_type_val = task_type_val.value
            
        return {
            "status": state.status,
            "task_type": task_type_val,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
            "request_id": state.request_id,
        }

    def _error_response(self, req_id: str, msg: str, err_type: str) -> dict:
        return {
            "status": Status.ERROR,
            "error_message": msg,
            "error_type": err_type,
            "request_id": req_id,
            "output_content": None,
            "clarification_message": None,
            "missing_fields": [],
            "task_type": None,
        }

    def _route_after_validation(self, state: DataAnalystState) -> str:
        return "clarify" if state.clarification_needed else "extract"

    def _route_after_extraction(self, state: DataAnalystState) -> str:
        return "clarify" if state.clarification_needed else "determine_task"

    def _route_after_determination(self, state: DataAnalystState) -> str:
        if state.task_type == TaskType.ANALYSIS:
            return "analysis"
        elif state.task_type == TaskType.INSIGHT:
            return "insight"
        elif state.task_type == TaskType.RECOMMENDATION:
            return "recommendation"
        return "default"
