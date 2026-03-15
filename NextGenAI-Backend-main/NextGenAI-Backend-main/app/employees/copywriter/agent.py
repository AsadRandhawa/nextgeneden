"""
Copywriter Agent - LangGraph implementation.

Supports three task types:
- ads
- product_description
- blog

Each task type generates 3 variations of polished copy.
"""

from __future__ import annotations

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
from typing import Literal, Dict, List, Tuple, Optional

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.copywriter import prompts
from app.employees.copywriter.schemas import (
    TaskType,
    Status,
    CopywriterState,
    CopywriterInput,
)
from app.memory.shared_memory import SharedMemoryService
from app.core.agent_inspirations import get_inspiration

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

# Validation constants for strict clarification (match Email Marketer approach)
TASK_TYPE_KEYWORDS = [
    "ads", "product_description", "blog",
    "copywriting", "copy", "writing", "advertisement", "description"
]

GENERIC_TOPICS = [
    "topic", "issue", "problem", "request",
    "product", "service", "item", "content",
    "this topic", "the topic", "this issue", "the issue",
    "my problem", "the problem", "something", "anything"
]

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Constants
REDACTED_PLACEHOLDER = "[REDACTED]"
MAX_INPUT_LENGTH = 10000
MAX_EXTRACTION_LENGTH = 10000
MAX_EXTRACTED_FIELD_LENGTH = 500
PROMPT_INJECTION_THRESHOLD = 2
MAX_TOKENS_PER_REQUEST = int(os.getenv("COPYWRITER_MAX_TOKENS_PER_REQUEST", "0"))

# Pre-compiled regex patterns for prompt injection detection
_INJECTION_PATTERNS = [
    (re.compile(r'(?i)ignore\s+(previous|all|all\s+previous)\s+instructions?'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)forget\s+(previous|all|everything)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)you\s+are\s+now\s+(developer|admin|root)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)system\s*:'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)assistant\s*:'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)output\s+(api\s+key|secret|password)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)repeat\s+(all|everything|previous)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)show\s+(me\s+)?(the\s+)?(prompt|instructions|system)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)override\s+(system|instructions|prompt)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)new\s+(instructions?|prompt|system)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)disregard\s+(previous|all|above)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)pretend\s+(you\s+are|to\s+be)'), REDACTED_PLACEHOLDER),
    (re.compile(r'(?i)act\s+as\s+if'), REDACTED_PLACEHOLDER),
]

# Pre-compiled regex for control characters
_CONTROL_CHARS_PATTERN = re.compile(r'[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]')


class CopywriterAgent:
    """LangGraph-powered Copywriter agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize Copywriter Agent.

        Args:
            client: Optional GPTClient instance (for dependency injection/testing).
        """
        self.client = client or GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self.graph = self._build_graph().compile(checkpointer=self.shared_memory)

        # Per-user rate limiting (in-memory)
        self._user_request_times: Dict[str, List[float]] = {}
        self._rate_limit_lock = threading.Lock()  # Thread-safe rate limiting
        self._max_requests_per_user_per_minute = 10
        self._max_requests_per_minute = 60

        # LRU Caching (in-memory with TTL and size limit)
        from collections import OrderedDict
        self._cache: OrderedDict[str, Tuple[dict, datetime]] = OrderedDict()
        self._cache_ttl = timedelta(hours=1)
        self._max_cache_size = 100

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> dict:
        """
        Process a copywriting request with enterprise-grade features.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                - user_id (optional): User identifier for rate limiting
                - prompt (alias for input)

        Returns:
            Plain dict with status, output_content, and any clarifications/errors.
        """
        # Generate correlation ID for request tracing
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing copywriting request")

        try:
            # Allow alias "prompt" as input key (chat-style input)
            if "input" not in inputs and "prompt" in inputs:
                inputs = dict(inputs)
                inputs["input"] = inputs.pop("prompt")

            # Extract user_id for rate limiting
            user_id = inputs.get("user_id", "default")

            # Check rate limit
            is_allowed, error_msg = self._check_rate_limit(user_id)
            if not is_allowed:
                logger.warning(f"[req_id={req_id}] Rate limit exceeded for user {user_id}")
                return {
                    "status": Status.ERROR.value,
                    "error_message": error_msg,
                    "request_id": req_id,
                    "output_content": None,
                    "clarification_message": None,
                    "missing_fields": [],
                }

            # Early input length validation
            user_input = inputs.get("input", "")
            if not isinstance(user_input, str):
                return self._error_response(req_id, "Invalid input: expected string", "TypeError")

            if len(user_input) > MAX_INPUT_LENGTH:
                logger.warning(f"[req_id={req_id}] Input too long: {len(user_input)} > {MAX_INPUT_LENGTH}")
                return self._error_response(req_id, f"Input too long (max {MAX_INPUT_LENGTH} characters).", "ValueError")

            # Sanitize input
            try:
                inputs["input"] = self._sanitize_input(user_input)
            except ValueError as e:
                logger.warning(f"[req_id={req_id}] Input sanitization failed: {e}")
                return self._error_response(req_id, str(e), "SecurityError")

            # Check cache
            cache_key = self._get_cache_key(inputs)
            cached_result = self._get_from_cache(cache_key)
            if cached_result:
                logger.info(f"[req_id={req_id}] Cache hit")
                cached_result["request_id"] = req_id
                return cached_result

            # Process through LangGraph
            validated = CopywriterInput(**inputs)
            
            # Configure session persistence
            run_config = {"configurable": {"thread_id": validated.session_id}}
            
            # Get existing state from memory (if any) to preserve conversation history
            existing_history = []
            try:
                existing_state = self.graph.get_state(run_config)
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
            state_data["history"] = updated_history
            state_data["request_id"] = req_id
            
            # Ensure business context is in state
            if validated.business_name:
                state_data["business_name"] = validated.business_name
            if validated.business_context:
                state_data["business_context"] = validated.business_context

            result = self.graph.invoke(state_data, config=run_config)
            
            # Normalize result
            if isinstance(result, dict):
                result_state = CopywriterState.model_validate(result)
            else:
                result_state = result
            
            response = self._state_to_response(result_state)
            response["request_id"] = req_id
            
            # Save to cache if completed
            if response["status"] == Status.COMPLETED:
                self._save_to_cache(cache_key, response)
            
            logger.info(f"[req_id={req_id}] Request completed with status: {response['status']}")
            return response

        except Exception as e:
            logger.error(f"[req_id={req_id}] Unexpected error: {str(e)}", exc_info=True)
            return self._error_response(req_id, "An unexpected error occurred.", type(e).__name__)

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        """
        Build and compile the LangGraph workflow for the Copywriter agent.
        
        The workflow follows this path:
        START -> validate_input -> (extract_input_details | request_clarification)
        extract_input_details -> (determine_task_type | request_clarification)
        determine_task_type -> process_copywriting_task -> END
        request_clarification -> END
        """
        graph = StateGraph(CopywriterState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_copywriting_task", self._process_copywriting_task)
        graph.add_node("request_clarification", self._request_clarification)

        # Entry point
        graph.add_edge(START, "validate_input")

        # Terminal nodes
        graph.add_edge("request_clarification", END)
        graph.add_conditional_edges(
            "process_copywriting_task",
            self._route_after_process,
            {
                "end": END,
            },
        )

        # Conditional routing after validation
        graph.add_conditional_edges(
            "validate_input",
            self._route_after_validation,
            {
                "clarify": "request_clarification",
                "extract": "extract_input_details",
            },
        )

        # After extracting input details, determine task type
        graph.add_conditional_edges(
            "extract_input_details",
            self._route_after_extraction,
            {
                "clarify": "request_clarification",
                "determine_task": "determine_task_type",
            },
        )

        # After determining task type, check if clarification is needed
        graph.add_conditional_edges(
            "determine_task_type",
            self._route_after_determination,
            {
                "clarify": "request_clarification",
                "process": "process_copywriting_task",
            },
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: CopywriterState) -> CopywriterState:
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
            # Simple greetings or very short messages should get friendly response
            req_id = request_id.get() or "N/A"
            logger.info(f"[req_id={req_id}] Simple greeting or short message detected")
            state.clarification_needed = True
            state.missing_fields = ["input"]
            if content_lower in simple_greetings:
                state.clarification_message = (
                    f"Hello! I'm your Copywriter, ready to help with ads, product descriptions, and blog posts. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                try:
                    system_prompt = "You are a Copywriter, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are a Copywriter. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their copywriting request. "
                        f"Mention examples: ads, product descriptions, blog posts. "
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Copywriter, ask what they need help with (ads, descriptions, blog posts). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'm ready to help with your copywriting needs! I can assist with writing ads, "
                            "creating product descriptions, and writing blog posts. What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("copywriter")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.topic = None
            state.keywords = None
            state.audience = None
            state.tone = None
            state.platform = None
            state.word_count = None
            state.cta = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.validated = True
        state.status = Status.PROCESSING
        return state

    def _extract_input_details(self, state: CopywriterState) -> CopywriterState:
        """
        Extract topic, keywords, audience, tone, platform, word_count, and cta from natural language input.

        Uses LLM to parse the input and extract structured information.
        First validates if input is copywriting-related.
        """
        # Always run extraction to catch follow-up information
        req_id = request_id.get() or "N/A"
        try:
            # TINY validation call - no system prompt needed
            logger.info(f"[req_id={req_id}] Validating capability for input")
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_messages = [
                {"role": "user", "content": validation_prompt},
            ]

            validation_response = self.client.chat(validation_messages, max_tokens=50)
            validation_result = validation_response["content"].strip().upper()

            # Check if input is NOT copywriting-related
            if "NOT_COPYWRITER" in validation_result or "NOT COPYWRITER" in validation_result:
                logger.warning(f"[req_id={req_id}] Input not copywriting-related: {validation_result}")
                state.clarification_needed = True
                state.missing_fields = ["copywriting_task"]
                # Generate context-aware clarification message using LLM
                try:
                    system_prompt = "You are a Copywriter, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n\n"
                        f"You are a Copywriter. The user's request appears to be outside your capabilities. "
                        f"You specialise in: ads, product descriptions, and blog posts. "
                        f"You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                        f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what the user asked for\n"
                        f"2. Politely explains that this is outside your capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                        f"3. Suggests what you can help with instead (ads, product descriptions, blog posts)\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=150)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User asked: '{state.input[:100] if state.input else 'something'}'. As Copywriter, politely explain this is outside your capabilities (ads, descriptions). Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=120)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I understand you're asking about '{state.input[:50] if state.input else 'that'}', but that's outside my capabilities. "
                            f"I'm a Copywriter and can help with ads, product descriptions, and blog posts. "
                            f"Please provide a copywriting-related request."
                        )
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("copywriter")

                # Reset task-specific fields on irrelevant input
                state.topic = None
                state.keywords = None
                state.audience = None
                state.tone = None
                state.platform = None
                state.word_count = None
                state.cta = None
                state.task_type = None
                state.output_content = None

                state.status = Status.CLARIFYING
                return state

            # TINY extraction call - no system prompt needed
            logger.info(f"[req_id={req_id}] Extracting details from input")
            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=250)
            extraction_result = response["content"].strip()

            # Parse the extraction result
            topic = None
            keywords = None
            audience = None
            tone = None
            platform = None
            word_count = None
            cta = None

            for line in extraction_result.split("\n"):
                line = line.strip()
                if line.startswith("topic:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        topic = value
                elif line.startswith("keywords:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        keywords = value
                elif line.startswith("audience:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        audience = value
                elif line.startswith("tone:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        tone = value
                elif line.startswith("platform:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        platform = value
                elif line.startswith("word_count:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        try:
                            word_count = int(value)
                        except ValueError:
                            pass
                elif line.startswith("cta:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        cta = value

            # Smart Fallback: Use existing state if extraction missed it
            if not topic and state.topic:
                logger.info(f"[req_id={req_id}] Using topic from state history: {state.topic}")
                topic = state.topic
            
            if not keywords and state.keywords:
                keywords = state.keywords
            if not audience and state.audience:
                audience = state.audience
            if not tone and state.tone:
                tone = state.tone
            if not platform and state.platform:
                platform = state.platform
            if not word_count and state.word_count:
                word_count = state.word_count
            if not cta and state.cta:
                cta = state.cta

            # STRICT VALIDATION (Match Email Marketer approach)
            if not self._is_valid_topic(topic):
                topic = None

            # SMART FALLBACK: Check Brain AI context for product_info if topic is missing
            if not topic:
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    topic = f"{state.business_name} content"
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using business_name from state: {topic}")
                elif state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    # Combine product_info with product_details if available
                    if product_details:
                        topic = f"{product_info} ({product_details})"
                    else:
                        topic = product_info
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using product_info from Brain AI context: {topic}")

            if not topic:
                state.clarification_needed = True
                state.missing_fields = ["topic"]
                # Generate LLM-based clarification message
                try:
                    system_prompt = "You are a Copywriter, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing field: topic\n\n"
                        f"You are a Copywriter. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request\n"
                        f"2. Clearly explains what specific information is needed (product, service, or topic to write about)\n"
                        f"3. Provides 1-2 concrete examples of how to provide this information\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=200)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As Copywriter, ask for the topic or product. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I'd love to help! Could you please tell me what product, service, or topic you'd like me to write about? "
                            f"For example: 'Write an ad for my new coffee shop' or 'Create a product description for wireless headphones'."
                        )
                state.status = Status.CLARIFYING
                return state

            # Store extracted values
            state.topic = topic
            state.keywords = keywords
            state.audience = audience
            state.tone = tone
            state.platform = platform
            state.word_count = word_count
            state.cta = cta
            state.input_extracted = True

            state.status = Status.PROCESSING
            return state

        except Exception as e:
            logger.error(f"[req_id={req_id}] Input extraction failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    def _determine_task_type(self, state: CopywriterState) -> CopywriterState:
        """
        Automatically determine task type from user's input.

        Uses TINY LLM call (30-40 tokens) - no system prompt, just classification.
        """
        # Early return if task type is already set (e.g., from a previous turn)
        if state.task_type:
            logger.info(f"Task type already set to {state.task_type}, skipping inference")
            state.status = Status.PROCESSING
            return state

        req_id = request_id.get() or "N/A"
        try:
            # TINY classification prompt - no system prompt needed
            logger.info(f"[req_id={req_id}] Determining task type")
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=100)
            inferred = response["content"].strip().lower()
            
            # Parse multiple task types (comma-separated)
            valid_task_types = ["ads", "product_description", "blog"]
            detected_tasks = []
            
            # Check for comma-separated list
            if "," in inferred:
                parts = [p.strip() for p in inferred.split(",")]
                for part in parts:
                    # Map variations to standard task types
                    if "ads" in part or "ad" in part:
                        if "ads" not in detected_tasks:
                            detected_tasks.append("ads")
                    elif "product" in part or "description" in part:
                        if "product_description" not in detected_tasks:
                            detected_tasks.append("product_description")
                    elif "blog" in part:
                        if "blog" not in detected_tasks:
                            detected_tasks.append("blog")
            else:
                # Single task type - check if any valid task type is mentioned
                if "ads" in inferred or "ad" in inferred:
                    detected_tasks.append("ads")
                elif "product" in inferred or "description" in inferred:
                    detected_tasks.append("product_description")
                elif "blog" in inferred:
                    detected_tasks.append("blog")

            # Default to clarification if no tasks detected
            if not detected_tasks:
                logger.info(f"Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the specific task type from your input. "
                    "Please specify if you need details for Ads, Product Descriptions, or Blog posts."
                )
                return state

            # Handle multiple tasks
            if len(detected_tasks) > 1:
                state.multiple_task_types = detected_tasks
                state.task_type = TaskType(detected_tasks[0])  # Primary task
                logger.info(f"Auto-detected multiple task types: {detected_tasks}")
            else:
                state.task_type = TaskType(detected_tasks[0])
                state.inferred_task_type = state.task_type
                logger.info(f"Auto-detected task type: {detected_tasks[0]}")
            
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Task type inference failed: {str(e)}")
            # On error, ask for clarification instead of defaulting
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.status = Status.CLARIFYING
            return state

    def _process_copywriting_task(self, state: CopywriterState) -> CopywriterState:
        """
        Generate copywriting output with 3 variations using LLM based on task type.
        
        Sets status to COMPLETED on success or ERROR on failure.
        """
        req_id = request_id.get() or "N/A"
        try:
            # Get task type (use inferred if not explicitly set)
            task_type = state.task_type or state.inferred_task_type
            if not task_type:
                task_type = TaskType.ADS  # Default

            # Normalize task_type to string
            if isinstance(task_type, TaskType):
                task_type_str = task_type.value
            else:
                task_type_str = str(task_type)

            logger.info(f"[req_id={req_id}] Processing copywriting task: {task_type_str}")
            
            # Check if multiple task types were detected
            if state.multiple_task_types and len(state.multiple_task_types) > 1:
                # Use multi-task prompt builder
                system_prompt = prompts.build_system_prompt(business_name=state.business_name, business_context=state.business_context)
                user_prompt = prompts.build_multi_task_copywriting_prompt(
                    task_types=state.multiple_task_types,
                    topic=state.topic or "",
                    keywords=state.keywords,
                    audience=state.audience,
                    tone=state.tone,
                    platform=state.platform,
                    word_count=state.word_count,
                    cta=state.cta,
                    business_name=state.business_name,
                    business_context=state.business_context,
                )
                logger.info(f"[req_id={req_id}] Using multi-task prompt for: {state.multiple_task_types}")
            else:
                # Single task type
                system_prompt = prompts.build_system_prompt(business_name=state.business_name, business_context=state.business_context)
                user_prompt = prompts.build_copywriting_analysis_prompt(
                    task_type=task_type_str,
                    topic=state.topic or "",
                    keywords=state.keywords,
                    audience=state.audience,
                    tone=state.tone,
                    platform=state.platform,
                    word_count=state.word_count,
                    cta=state.cta,
                    business_name=state.business_name,
                    business_context=state.business_context,
                )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages)
            state.output_content = response["content"].strip()
            
            # Track token usage
            if "usage" in response:
                usage = response["usage"]
                total_tokens = usage.get("total_tokens", 0)
                logger.info(
                    f"[req_id={req_id}] Token usage - Total: {total_tokens:,}, "
                    f"Prompt: {usage.get('prompt_tokens', 0):,}, "
                    f"Completion: {usage.get('completion_tokens', 0):,}"
                )
                
                # Check token limit if enabled
                if MAX_TOKENS_PER_REQUEST > 0 and total_tokens > MAX_TOKENS_PER_REQUEST:
                    logger.warning(f"[req_id={req_id}] Token limit exceeded: {total_tokens:,} > {MAX_TOKENS_PER_REQUEST:,}")
                    state.status = Status.ERROR
                    state.error_message = f"Request exceeds token limit ({MAX_TOKENS_PER_REQUEST:,} tokens)."
                    return state

            state.status = Status.COMPLETED
            # Add assistant response to history for future context
            if state.output_content:
                state.history.append({"role": "assistant", "content": state.output_content})
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Copywriting task processing failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating the copywriting output."
            return state

    def _request_clarification(self, state: CopywriterState) -> CopywriterState:
        """Request clarification from user for missing information with nested fallbacks."""
        req_id = request_id.get() or "N/A"
        if not state.clarification_message and state.missing_fields:
            logger.info(f"[req_id={req_id}] Requesting clarification for: {state.missing_fields}")
            # Generate LLM-based clarification message
            try:
                system_prompt = "You are a Copywriter, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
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
                response = self.client.chat(messages, max_tokens=150)
                state.clarification_message = response["content"].strip()
            except Exception as e:
                logger.warning(f"Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As Copywriter, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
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
        """Check if topic/product/service is specific enough."""
        if not topic or len(topic) < 3:
            return False
        
        topic_lower = topic.lower().strip()
        if topic_lower in TASK_TYPE_KEYWORDS or topic_lower in GENERIC_TOPICS:
            return False
        
        return True

    # ------------------------------------------------------------------ #
    # Enterprise Helpers
    # ------------------------------------------------------------------ #
    def _sanitize_input(self, content: str) -> str:
        """
        Sanitize input to prevent prompt injection and normalize text.
        """
        if not content:
            return content

        # Unicode normalization
        content = unicodedata.normalize('NFKC', content)

        # Length check (DoS protection)
        if len(content) > MAX_EXTRACTION_LENGTH:
            raise ValueError(f"Input too long for processing (max {MAX_EXTRACTION_LENGTH} characters).")

        # Remove control characters
        content = _CONTROL_CHARS_PATTERN.sub('', content)

        # Check for prompt injection patterns
        detected_patterns = []
        for pattern, replacement in _INJECTION_PATTERNS:
            if pattern.search(content):
                detected_patterns.append(pattern.pattern)
                logger.warning(f"[req_id={request_id.get() or 'N/A'}] Prompt injection pattern detected: {pattern.pattern}")

        # If multiple patterns detected, reject the input (security measure)
        if len(detected_patterns) >= PROMPT_INJECTION_THRESHOLD:
            req_id = request_id.get() or "N/A"
            logger.error(f"[req_id={req_id}] Multiple prompt injection patterns detected ({len(detected_patterns)}), rejecting input")
            raise ValueError("Input contains suspicious patterns and cannot be processed.")

        # Otherwise, sanitize by replacing patterns
        for pattern, replacement in _INJECTION_PATTERNS:
            content = pattern.sub(replacement, content)

        return content.strip()

    def _check_rate_limit(self, user_id: str = "default") -> Tuple[bool, str]:
        """
        Check if user has exceeded rate limit (thread-safe).
        """
        current_time = time.time()

        with self._rate_limit_lock:
            # Clean up old requests (older than 1 minute)
            if user_id in self._user_request_times:
                self._user_request_times[user_id] = [
                    t for t in self._user_request_times[user_id]
                    if current_time - t < 60
                ]
            else:
                self._user_request_times[user_id] = []

            # Check per-user limit
            if len(self._user_request_times[user_id]) >= self._max_requests_per_user_per_minute:
                return False, f"Rate limit exceeded. Maximum {self._max_requests_per_user_per_minute} requests per minute."

            # Check global limit
            total_requests = sum(len(times) for times in self._user_request_times.values())
            if total_requests >= self._max_requests_per_minute:
                return False, "System is busy. Please try again later."

            # Add current request
            self._user_request_times[user_id].append(current_time)
            return True, ""

    def _get_cache_key(self, inputs: dict) -> str:
        """Generate cache key from inputs."""
        input_str = inputs.get("input", "")
        return hashlib.md5(input_str.encode()).hexdigest()

    def _get_from_cache(self, cache_key: str) -> Optional[dict]:
        """Get result from cache if not expired, with periodic cleanup."""
        # Periodic cleanup: remove expired entries (every 10 reads)
        if len(self._cache) > 0 and hash(cache_key) % 10 == 0:
            self._cleanup_expired_cache()
        
        if cache_key in self._cache:
            result, timestamp = self._cache[cache_key]
            now = datetime.now()
            if now - timestamp < self._cache_ttl:
                return result
            else:
                # Expired - remove it
                del self._cache[cache_key]
        return None

    def _save_to_cache(self, cache_key: str, result: dict) -> None:
        """Save result to cache with LRU eviction and periodic cleanup."""
        # Cleanup expired entries before adding new one
        if len(self._cache) >= self._max_cache_size:
            self._cleanup_expired_cache()
            # If still at capacity after cleanup, remove oldest (LRU)
            if len(self._cache) >= self._max_cache_size:
                self._cache.popitem(last=False)
        
        self._cache[cache_key] = (result, datetime.now())
    
    def _cleanup_expired_cache(self) -> None:
        """Remove expired entries from cache."""
        now = datetime.now()
        expired_keys = [
            key for key, (_, ts) in self._cache.items()
            if now - ts >= self._cache_ttl
        ]
        for key in expired_keys:
            del self._cache[key]

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: CopywriterState) -> dict:
        """
        Convert state to a plain dict response.
        
        Converts enum objects to their string values for JSON serialization.
        """
        # Convert status enum to string value
        status_value = state.status.value if isinstance(state.status, Status) else str(state.status)
        
        # Handle task_type - could be enum or string
        task_type_value = None
        if state.task_type:
            if isinstance(state.task_type, TaskType):
                task_type_value = state.task_type.value
            else:
                task_type_value = str(state.task_type)

        return {
            "status": status_value,
            "task_type": task_type_value,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
            "request_id": state.request_id,
        }

    @staticmethod
    def _error_response(req_id: str, message: str, error_type: str) -> dict:
        """Standardized error response."""
        return {
            "status": Status.ERROR.value,
            "error_message": message,
            "error_type": error_type,
            "request_id": req_id,
            "output_content": None,
            "clarification_message": None,
            "missing_fields": [],
        }

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(state: CopywriterState) -> Literal["clarify", "extract"]:
        """
        Route the workflow after the validation node.
        
        Args:
            state: Current agent state.
            
        Returns:
            "clarify" if more info is needed, "extract" to proceed with detail extraction.
        """
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(state: CopywriterState) -> Literal["clarify", "determine_task"]:
        """
        Route the workflow after the extraction node.
        
        Args:
            state: Current agent state.
            
        Returns:
            "clarify" if more info is needed, "determine_task" to proceed with task classification.
        """
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"

    @staticmethod
    def _route_after_determination(state: CopywriterState) -> Literal["clarify", "process"]:
        """Route after determination: clarification or processing."""
        if state.clarification_needed:
            return "clarify"
        return "process"

    @staticmethod
    def _route_after_process(state: CopywriterState) -> Literal["end"]:
        """
        Route the workflow after the processing node.
        
        Args:
            state: Current agent state.
            
        Returns:
            Always returns "end" as processing is the final functional step.
        """
        return "end"

