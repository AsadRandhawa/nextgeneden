import logging
import re
import threading
import time
import os
from typing import Literal, Optional, Dict, List
from collections import deque
from dataclasses import dataclass, field

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.business_strategist import prompts
from app.employees.business_strategist.schemas import (
    TaskType,
    Status,
    BusinessStrategistState,
    BusinessStrategistInput,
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
    "strategic plan", "market analysis", "action roadmap",
    "business strategy", "strategy", "plan", "analysis", "roadmap"
]

GENERIC_TOPICS = [
    "topic", "issue", "problem", "request",
    "business", "company", "startup", "venture",
    "this topic", "the topic", "this issue", "the issue",
    "my problem", "the problem", "something", "anything"
]


# ------------------------------------------------------------------ #
# Exceptions
# ------------------------------------------------------------------ #
class BusinessStrategistError(Exception):
    """Base exception for Business Strategist Agent."""
    pass


class LLMError(BusinessStrategistError):
    """Raised when LLM call fails."""
    def __init__(self, message: str, original_error: Optional[Exception] = None):
        self.original_error = original_error
        super().__init__(message)


class ValidationError(BusinessStrategistError):
    """Raised when input validation fails."""
    def __init__(self, message: str, field: Optional[str] = None):
        self.field = field
        super().__init__(message)


class SecurityError(BusinessStrategistError):
    """Raised when a security violation is detected (e.g., prompt injection)."""
    pass


class RateLimitError(BusinessStrategistError):
    """Raised when rate limit is exceeded."""
    pass


# ------------------------------------------------------------------ #
# Configuration
# ------------------------------------------------------------------ #
@dataclass
class BusinessStrategistConfig:
    """Configuration for Business Strategist agent."""
    # LLM Settings
    model: str = os.getenv("LLM_MODEL", "gpt-4.1")
    temperature: float = float(os.getenv("LLM_TEMPERATURE", "0.7"))
    max_tokens: int = int(os.getenv("LLM_MAX_TOKENS", "1500"))
    timeout: int = int(os.getenv("LLM_TIMEOUT", "60"))
    max_retries: int = int(os.getenv("LLM_MAX_RETRIES", "3"))

    # Security Settings
    enable_sanitization: bool = os.getenv("STRATEGIST_ENABLE_SANITIZATION", "True").lower() == "true"
    max_input_length: int = int(os.getenv("STRATEGIST_MAX_INPUT_LENGTH", "4000"))

    # Performance Settings
    enable_cache: bool = os.getenv("STRATEGIST_ENABLE_CACHE", "True").lower() == "true"
    cache_size: int = int(os.getenv("STRATEGIST_CACHE_SIZE", "100"))
    
    # Rate Limiting
    enable_rate_limiting: bool = os.getenv("STRATEGIST_ENABLE_RATE_LIMITING", "True").lower() == "true"
    rate_limit_requests: int = int(os.getenv("STRATEGIST_RATE_LIMIT_REQUESTS", "10"))
    rate_limit_window: int = int(os.getenv("STRATEGIST_RATE_LIMIT_WINDOW", "60"))

    @classmethod
    def from_env(cls):
        return cls()


class BusinessStrategistAgent:
    """Enterprise LangGraph-powered Business Strategist agent."""

    def __init__(
        self, 
        client: Optional[GPTClient] = None, 
        config: Optional[BusinessStrategistConfig] = None
    ) -> None:
        """Initialize the Business Strategist agent."""
        self.config = config or BusinessStrategistConfig.from_env()
        self.client = client or GPTClient(
            model=self.config.model,
            temperature=self.config.temperature,
            max_tokens=self.config.max_tokens,
            timeout=self.config.timeout,
            max_retries=self.config.max_retries
        )
        self.shared_memory = SharedMemoryService().get_memory()
        self.graph = self._build_graph().compile(checkpointer=self.shared_memory)
        
        # In-memory rate limiting state (user_id -> deque of timestamps)
        self._rate_limit_data: Dict[str, deque] = {}
        self._rate_limit_lock = threading.Lock()  # Thread-safe rate limiting
        
        # LRU Cache for responses
        self._response_cache = {}

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict, user_id: str = "default") -> dict:
        """
        Process a business strategy request (synchronous wrapper for async implementation).
        
        This method is called from asyncio.to_thread() in the API layer,
        so it runs in a separate thread and can safely use asyncio.run().
        """
        import asyncio
        # Safe to use asyncio.run() since this runs in a thread pool via asyncio.to_thread()
        return asyncio.run(self.ainvoke(inputs, user_id))

    async def ainvoke(self, inputs: dict, user_id: str = "default") -> dict:
        """
        Process a business strategy request asynchronously.
        """
        # 1. Rate Limiting
        if self.config.enable_rate_limiting:
            self._check_rate_limit(user_id)

        # 2. Input Normalization
        if "input" not in inputs and "prompt" in inputs:
            inputs = dict(inputs)
            inputs["input"] = inputs.pop("prompt")

        # 3. Caching
        cache_key = f"{user_id}:{inputs.get('input', '')}"
        if self.config.enable_cache and cache_key in self._response_cache:
            logger.info(f"Cache hit for user {user_id}")
            return self._response_cache[cache_key]

        # 4. Sanitization with error handling
        try:
            if self.config.enable_sanitization:
                inputs["input"] = self._sanitize_input(inputs.get("input", ""))
        except SecurityError as e:
            logger.warning(f"Security violation detected for user {user_id}: {e}")
            return {
                "status": Status.ERROR.value,
                "error_message": str(e),
                "task_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }
        except Exception as e:
            logger.error(f"Unexpected error during sanitization for user {user_id}: {e}")
            return {
                "status": Status.ERROR.value,
                "error_message": "Input processing failed. Please try again.",
                "task_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }

        # 5. Validation with error handling
        try:
            validated = BusinessStrategistInput(**inputs)
        except Exception as e:
            logger.warning(f"Validation failed for user {user_id}: {e}")
            return {
                "status": Status.ERROR.value,
                "error_message": "Invalid input format. Please check your request and try again.",
                "task_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }
        
        # Configure session persistence with agent-specific thread_id to prevent state leakage
        agent_specific_thread_id = f"{validated.session_id}_business_strategist"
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
                
            logger.debug(f"Loaded {len(existing_history)} messages from history")
        except Exception as e:
            # If no existing state or error, start fresh
            logger.debug(f"No existing state found or error loading: {e}")
            existing_history = []
        
        # Append new message to existing history
        updated_history = existing_history + [{"role": "user", "content": validated.input}]
        
        # Truncate history to prevent LangSmith payload size issues
        if len(updated_history) > MAX_HISTORY_MESSAGES:
            original_count = len(updated_history)
            updated_history = updated_history[-MAX_HISTORY_MESSAGES:]
            req_id = request_id.get() or "N/A"
            logger.info(f"[req_id={req_id}] History truncated: {original_count} → {MAX_HISTORY_MESSAGES} messages (prevents LangSmith payload size issues)")
        
        # Prepare state data with updated history
        state_data = validated.model_dump()
        state_data["history"] = updated_history
        
        # 6. Execution
        result = await self.graph.ainvoke(state_data, config=run_config)
        
        if isinstance(result, dict):
            result_state = BusinessStrategistState.model_validate(result)
        else:
            result_state = result
            
        response = self._state_to_response(result_state)
        
        # 7. Cache Result
        if self.config.enable_cache and result_state.status == Status.COMPLETED:
            if len(self._response_cache) >= self.config.cache_size:
                self._response_cache.pop(next(iter(self._response_cache)))
            self._response_cache[cache_key] = response
            
        return response

    # ------------------------------------------------------------------ #
    # Middleware & Security
    # ------------------------------------------------------------------ #
    def _check_rate_limit(self, user_id: str):
        """Simple in-memory rate limiter (thread-safe)."""
        now = time.time()
        
        with self._rate_limit_lock:
            if user_id not in self._rate_limit_data:
                self._rate_limit_data[user_id] = deque()
            
            user_history = self._rate_limit_data[user_id]
            while user_history and user_history[0] < now - self.config.rate_limit_window:
                user_history.popleft()
                
            if len(user_history) >= self.config.rate_limit_requests:
                logger.warning(f"Rate limit exceeded for user {user_id}")
                raise RateLimitError(f"Rate limit exceeded. Max {self.config.rate_limit_requests} requests per {self.config.rate_limit_window}s.")
            
            user_history.append(now)

    def _sanitize_input(self, text: str) -> str:
        """Sanitize input for security (prompt injection, control characters)."""
        if not text:
            return ""
            
        # Remove control characters
        text = "".join(ch for ch in text if ord(ch) >= 32 or ch in "\n\r\t")
        
        # Detect common prompt injection patterns
        injection_patterns = [
            r"(?i)ignore previous instructions",
            r"(?i)system prompt",
            r"(?i)you are now",
            r"(?i)forget everything",
        ]
        for pattern in injection_patterns:
            if re.search(pattern, text):
                logger.warning(f"Potential prompt injection detected: {pattern}")
                raise SecurityError("Potential security violation detected in input.")
                
        return text.strip()

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(BusinessStrategistState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_strategy_task", self._process_strategy_task)
        graph.add_node("format_output", self._format_output)
        graph.add_node("request_clarification", self._request_clarification)
        graph.add_node("handle_error", self._handle_error)

        # Entry point
        graph.add_edge(START, "validate_input")

        graph.add_edge("format_output", END)
        graph.add_edge("request_clarification", END)
        graph.add_edge("handle_error", END)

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

        # After determining task type, always go to processing
        graph.add_edge("determine_task_type", "process_strategy_task")

        # After processing, route based on success/error
        graph.add_conditional_edges(
            "process_strategy_task",
            self._route_after_process,
            {
                "format": "format_output",
                "error": "handle_error",
            },
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations (Async)
    # ------------------------------------------------------------------ #
    async def _validate_input(self, state: BusinessStrategistState) -> BusinessStrategistState:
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
                    f"Hello! I'm your Business Strategist, ready to help with strategic plans, market analyses, and action roadmaps. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                try:
                    system_prompt = "You are a Business Strategist, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are a Business Strategist. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their business strategy request. "
                        f"Mention examples: strategic plans, market analyses, action roadmaps. "
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = await self.client.chat_async(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Business Strategist, ask what they need help with (strategic plans, market analyses, roadmaps). Keep under 2 sentences."}
                        ]
                        response = await self.client.chat_async(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'm ready to help with your business strategy needs! I can assist with strategic plans, "
                            "market analyses, and action roadmaps. What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("business_strategist")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.business_type = None
            state.goal = None
            state.budget = None
            state.geography = None
            state.timeline = None
            state.current_situation = None
            state.target_market = None
            state.industry_context = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.validated = True
        state.status = Status.PROCESSING
        return state

    async def _extract_input_details(self, state: BusinessStrategistState) -> BusinessStrategistState:
        """
        Extract details and validate capability with nested fallbacks.
        """
        # Always run extraction to catch follow-up information
        try:
            # TINY validation call - no system prompt needed
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_response = await self.client.chat_async([{"role": "user", "content": validation_prompt}], max_tokens=50)
            validation_result = validation_response["content"].strip().upper()

            if "NOT_BUSINESS_STRATEGY" in validation_result:
                state.clarification_needed = True
                state.missing_fields = ["business_strategy_task"]
                # Generate context-aware clarification message using LLM
                try:
                    system_prompt = "You are a Business Strategist, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n\n"
                        f"You are a Business Strategist. The user's request appears to be outside your capabilities. "
                        f"You specialise in: strategic plans, market analyses, and action roadmaps. "
                        f"You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                        f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what the user asked for\n"
                        f"2. Politely explains that this is outside your capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                        f"3. Suggests what you can help with instead (strategic plans, market analyses, roadmaps)\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = await self.client.chat_async(messages, max_tokens=150)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User asked: '{state.input[:100] if state.input else 'something'}'. As Business Strategist, politely explain this is outside your capabilities (strategic plans, market analyses). Keep under 3 sentences."}
                        ]
                        response = await self.client.chat_async(messages, max_tokens=120)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I understand you're asking about '{state.input[:50] if state.input else 'that'}', but that's outside my capabilities. "
                            f"I'm a Business Strategist and can help with strategic plans, market analyses, and action roadmaps. "
                            f"Please provide a business strategy-related request."
                        )
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("business_strategist")

                # Reset task-specific fields on irrelevant input
                state.business_type = None
                state.goal = None
                state.budget = None
                state.geography = None
                state.timeline = None
                state.current_situation = None
                state.target_market = None
                state.industry_context = None
                state.task_type = None
                state.output_content = None

                state.status = Status.CLARIFYING
                return state

            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            response = await self.client.chat_async([{"role": "user", "content": user_prompt}], max_tokens=400)
            extraction_result = response["content"].strip()

            # Simple parsing logic (can be improved with JSON mode)
            business_type = None
            goal = None
            budget = None
            geography = None
            timeline = None
            current_situation = None
            target_market = None
            industry_context = None

            for line in extraction_result.split("\n"):
                if ":" in line:
                    key, value = line.split(":", 1)
                    key = key.strip().lower()
                    value = value.strip()
                    if value.lower() != "null" and value:
                        # Map extracted keys to state attributes
                        if key == "business_type":
                            business_type = value
                        elif key == "goal":
                            goal = value
                        elif key == "budget":
                            budget = value
                        elif key == "geography":
                            geography = value
                        elif key == "timeline":
                            timeline = value
                        elif key == "current_situation":
                            current_situation = value
                        elif key == "target_market":
                            target_market = value
                        elif key == "industry_context":
                            industry_context = value

            # Smart Fallback: Use existing state if extraction missed it
            if not business_type and state.business_type:
                business_type = state.business_type
            if not goal and state.goal:
                goal = state.goal
            if not budget and state.budget:
                budget = state.budget
            if not geography and state.geography:
                geography = state.geography
            if not timeline and state.timeline:
                timeline = state.timeline
            if not current_situation and state.current_situation:
                current_situation = state.current_situation
            if not target_market and state.target_market:
                target_market = state.target_market
            if not industry_context and state.industry_context:
                industry_context = state.industry_context

            # Update state
            state.business_type = business_type
            state.goal = goal
            state.budget = budget
            state.geography = geography
            state.timeline = timeline
            state.current_situation = current_situation
            state.target_market = target_market
            state.industry_context = industry_context

            # STRICT VALIDATION (Match Email Marketer approach)
            if not self._is_valid_topic(state.business_type):
                state.business_type = None
            if not self._is_valid_topic(state.goal):
                state.goal = None

            # SMART FALLBACK: Check Brain AI context for product_info if business_type is missing
            if not state.business_type:
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    state.business_type = f"{state.business_name} business"
                    logger.info(f"Using business_name from state for business_type: {state.business_name}")
                elif state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    # Use product_info as business_type hint
                    if product_details:
                        state.business_type = f"{product_info} ({product_details})"
                    else:
                        state.business_type = product_info
                    logger.info(f"Using product_info from Brain AI context for business_type: {state.business_type}")

            if not state.business_type or not state.goal:
                missing = []
                if not state.business_type: missing.append("business_type")
                if not state.goal: missing.append("goal")
                state.clarification_needed = True
                state.missing_fields = missing
                # Generate LLM-based clarification message
                try:
                    system_prompt = "You are a Business Strategist, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing fields: {', '.join(missing)}\n\n"
                        f"You are a Business Strategist. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request\n"
                        f"2. Clearly explains what specific information is needed ({', '.join(f.replace('_', ' ') for f in missing)})\n"
                        f"3. Provides 1-2 concrete examples of how to provide this information\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = await self.client.chat_async(messages, max_tokens=200)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As Business Strategist, ask for the {', '.join(missing)}. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = await self.client.chat_async(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I'd love to help! Could you please tell me your business type and your goal? "
                            f"For example: 'I have a coffee shop and want to increase sales' or 'I'm starting a tech company and need a market analysis'."
                        )
                state.status = Status.CLARIFYING
                return state

            state.input_extracted = True
            state.status = Status.PROCESSING
            return state

        except Exception as e:
            logger.error(f"Input extraction failed: {str(e)}")
            state.status = Status.CLARIFYING
            state.clarification_message = "I had trouble understanding your request. Please provide more details."
            return state

    async def _determine_task_type(self, state: BusinessStrategistState) -> BusinessStrategistState:
        """
        Automatically determine task type from user's input.
        """
        # Early return if task type is already set (e.g., from a previous turn)
        if state.task_type:
            logger.info(f"Task type already set to {state.task_type}, skipping inference")
            return state

        try:
            # Classification prompt
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            response = await self.client.chat_async([{"role": "user", "content": user_prompt}], max_tokens=100)
            inferred = response["content"].strip().lower()

            valid_task_types = ["strategic_plan", "market_analysis", "action_roadmap"]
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
                # Single task type
                for task_value in valid_task_types:
                    if task_value in inferred or inferred in task_value:
                        detected_tasks.append(task_value)
                        break
            
            # Ask for clarification if task type is unclear
            if not detected_tasks:
                logger.info(f"Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the specific task type from your input. "
                    "Please specify if you need a Strategic Plan, Market Analysis, or Action Roadmap."
                )
                state.status = Status.CLARIFYING
                return state

            # Store task type(s)
            if len(detected_tasks) > 1:
                state.multiple_task_types = detected_tasks
                state.task_type = TaskType(detected_tasks[0])
                logger.info(f"Auto-detected multiple task types: {detected_tasks}")
            else:
                state.task_type = TaskType(detected_tasks[0])
                state.inferred_task_type = state.task_type
                logger.info(f"Auto-detected task type: {detected_tasks[0]}")
            
            return state
        except Exception as e:
            logger.error(f"Task type inference failed: {e}")
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.clarification_message = (
                "I couldn't determine the specific task type from your input. "
                "Please specify if you need a Strategic Plan, Market Analysis, or Action Roadmap."
            )
            state.status = Status.CLARIFYING
            return state

    async def _process_strategy_task(self, state: BusinessStrategistState) -> BusinessStrategistState:
        try:
            # Get Brain AI context from state (shared across all agents)
            business_name = state.business_name
            business_context = state.business_context
            
            # Check if multiple task types were detected
            if state.multiple_task_types and len(state.multiple_task_types) > 1:
                # Use multi-task prompt builder
                system_prompt = prompts.build_system_prompt(
                    business_name=business_name,
                    business_context=business_context,
                )
                user_prompt = prompts.build_multi_task_strategy_prompt(
                    task_types=state.multiple_task_types,
                    business_type=state.business_type or "",
                    goal=state.goal or "",
                    budget=state.budget,
                    geography=state.geography,
                    timeline=state.timeline,
                    current_situation=state.current_situation,
                    target_market=state.target_market,
                    industry_context=state.industry_context,
                    business_name=business_name,
                    business_context=business_context,
                )
                logger.info(f"Using multi-task prompt for: {state.multiple_task_types}")
            else:
                # Single task type
                if not state.task_type and not state.inferred_task_type:
                    state.clarification_needed = True
                    state.missing_fields = ["task_type"]
                    state.clarification_message = (
                        "I need to know which type of strategy you'd like. "
                        "Please specify: Strategic Plan, Market Analysis, or Action Roadmap."
                    )
                    state.status = Status.CLARIFYING
                    return state
                task_type = state.task_type or state.inferred_task_type
                system_prompt = prompts.build_system_prompt(
                    business_name=business_name,
                    business_context=business_context,
                )
                user_prompt = prompts.build_strategy_analysis_prompt(
                    task_type=str(task_type),
                    business_type=state.business_type or "",
                    goal=state.goal or "",
                    budget=state.budget,
                    geography=state.geography,
                    timeline=state.timeline,
                    current_situation=state.current_situation,
                    target_market=state.target_market,
                    industry_context=state.industry_context,
                    business_name=business_name,
                    business_context=business_context,
                )

            response = await self.client.chat_async([
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ])
            state.output_content = response["content"].strip()
            return state
        except Exception as e:
            logger.error(f"Processing failed: {e}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating your strategy."
            return state

    async def _format_output(self, state: BusinessStrategistState) -> BusinessStrategistState:
        state.status = Status.COMPLETED
        # Add assistant response to history for future context
        if state.output_content:
            state.history.append({"role": "assistant", "content": state.output_content})
        return state

    async def _request_clarification(self, state: BusinessStrategistState) -> BusinessStrategistState:
        """Request clarification from user for missing information with nested fallbacks."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            try:
                system_prompt = "You are a Business Strategist, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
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
                response = await self.client.chat_async(messages, max_tokens=150)
                state.clarification_message = response["content"].strip()
            except Exception as e:
                logger.warning(f"Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As Business Strategist, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = await self.client.chat_async(messages, max_tokens=100)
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
        """Check if topic/business type/goal is specific enough."""
        if not topic or len(topic) < 3:
            return False
        
        topic_lower = topic.lower().strip()
        if topic_lower in TASK_TYPE_KEYWORDS or topic_lower in GENERIC_TOPICS:
            return False
        
        return True

    async def _handle_error(self, state: BusinessStrategistState) -> BusinessStrategistState:
        # The error message is already set in previous nodes or defaults
        state.status = Status.ERROR
        return state

    # ------------------------------------------------------------------ #
    # Helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: BusinessStrategistState) -> dict:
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
        }

    @staticmethod
    def _route_after_validation(state: BusinessStrategistState) -> Literal["clarify", "extract"]:
        return "clarify" if state.clarification_needed else "extract"

    @staticmethod
    def _route_after_extraction(state: BusinessStrategistState) -> Literal["clarify", "determine_task"]:
        return "clarify" if state.clarification_needed else "determine_task"

    @staticmethod
    def _route_after_process(state: BusinessStrategistState) -> Literal["format", "error"]:
        return "error" if state.status == Status.ERROR else "format"
