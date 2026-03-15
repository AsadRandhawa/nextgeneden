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
    CustomerSupportState,
    CustomerSupportInput,
)
from .config import config

from app.memory.shared_memory import SharedMemoryService
from app.core.agent_inspirations import get_inspiration

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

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


from langgraph.checkpoint.memory import MemorySaver

class CustomerSupportAssistantAgent:
    """LangGraph-powered Customer Support Assistant agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize Customer Support Assistant Agent.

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
        Process a customer support request (synchronous wrapper for async implementation).
        
        This method is called from asyncio.to_thread() in the API layer,
        so it runs in a separate thread and can safely use asyncio.run().
        """
        import asyncio
        # Safe to use asyncio.run() since this runs in a thread pool via asyncio.to_thread()
        return asyncio.run(self._process_async(inputs))
    
    async def _process_async(self, inputs: dict) -> dict:
        """
        Process a customer support request asynchronously (internal implementation).
        """
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing customer support request")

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
                return cached_result

            # Process through LangGraph with session support
            validated = CustomerSupportInput(**inputs)
            
            # Prepare state data
            state_data = validated.model_dump()
            state_data["status"] = Status.PENDING
            state_data["request_id"] = req_id
            
            # Configure session persistence with agent-specific thread_id to prevent state leakage
            agent_specific_thread_id = f"{validated.session_id}_customer_support_assistant"
            run_config = {
                "configurable": {"thread_id": agent_specific_thread_id},
                "run_name": f"CustomerSupport-{req_id[:8]}",
                "tags": ["customer-support", "production"],
                "metadata": {
                    "agent": "customer_support_assistant",
                    "user_id": validated.user_id,
                    "session_id": validated.session_id,
                    "request_id": req_id,
                }
            }
            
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
            
            state_data["history"] = updated_history
            
            result = await self.graph.ainvoke(state_data, config=run_config)
            
            if isinstance(result, dict):
                result_state = CustomerSupportState.model_validate(result)
            else:
                result_state = result
            
            response = self._state_to_response(result_state)
            response["request_id"] = req_id
            
            if response["status"] == Status.COMPLETED:
                self._save_to_cache(cache_key, response)
            
            return response

        except Exception as e:
            logger.error(f"[req_id={req_id}] Unexpected error: {str(e)}", exc_info=True)
            return self._error_response(req_id, "An unexpected error occurred.", type(e).__name__)

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        """Build LangGraph workflow."""
        graph = StateGraph(CustomerSupportState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_customer_support_task", self._process_customer_support_task)
        graph.add_node("request_clarification", self._request_clarification)

        graph.add_edge(START, "validate_input")
        graph.add_edge("request_clarification", END)
        
        graph.add_conditional_edges(
            "validate_input",
            self._route_after_validation,
            {"clarify": "request_clarification", "extract": "extract_input_details"}
        )
        graph.add_conditional_edges(
            "extract_input_details",
            self._route_after_extraction,
            {
                "clarify": "request_clarification",
                "determine_task": "determine_task_type",
                "process": "process_customer_support_task"
            }
        )
        graph.add_conditional_edges(
            "determine_task_type",
            self._route_after_determination,
            {
                "clarify": "request_clarification",
                "process": "process_customer_support_task"
            }
        )
        graph.add_edge("process_customer_support_task", END)

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    async def _validate_input(self, state: CustomerSupportState) -> CustomerSupportState:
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

        # Check for valid short commands before rejecting
        valid_short_commands = {"faq", "reply", "summary", "email", "draft"}
        is_valid_command = len(user_input.split()) <= 2 and any(cmd in content_lower for cmd in valid_short_commands)

        if not user_input or content_lower in simple_greetings or (len(user_input.split()) <= 2 and not is_follow_up and not is_valid_command):
            clarification_message = ""
            if content_lower in simple_greetings:
                clarification_message = (
                    f"Hello! I'm your Customer Support Assistant, ready to help with FAQs, replies, ticket summaries, and email drafts. "
                    f"What would you like me to help you with today?"
                )
            else:
                try:
                    system_prompt = "You are a Customer Support Assistant, an internal business employee. Generate a clear, friendly clarification message."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty)'}'\n\n"
                        f"Generate a brief, helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what they might be trying to do\n"
                        f"2. Explains what customer support information you need\n"
                        f"3. Provides 1-2 examples (FAQs, email drafts, ticket summaries)\n"
                        f"Use Australian spelling."
                    )
                    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]
                    response = await self._chat_with_retry(messages, max_tokens=150)
                    clarification_message = response["content"].strip()
                except Exception:
                    clarification_message = "I'm ready to help with your customer support needs! I can assist with FAQs, replies, ticket summaries, and email drafts. What would you like me to help you with?"
            
            # Add inspiration to the message
            clarification_message += get_inspiration("customer_support_assistant")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.topic = None
            state.ticket_history = None
            state.policy_documents = None
            state.task_type = None
            state.output_content = None
            
            state.clarification_needed = True
            state.missing_fields = ["input"]
            state.clarification_message = clarification_message
            state.status = Status.CLARIFYING
            # Add clarification message to history for future context
            if clarification_message:
                state.history.append({"role": "assistant", "content": clarification_message})
            return state

        state.validated = True
        state.status = Status.PROCESSING
        # Explicitly clear transient flags from previous turns
        state.clarification_needed = False
        state.clarification_message = None
        state.missing_fields = []
        return state

    async def _extract_input_details(self, state: CustomerSupportState) -> CustomerSupportState:
        """
        Extract details and validate capability with nested fallbacks.
        """
        # Always run extraction to catch follow-up information
        req_id = request_id.get() or "N/A"
        try:
            # Capability check
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_response = await self._chat_with_retry([{"role": "user", "content": validation_prompt}], max_tokens=50)
            validation_result = validation_response["content"].strip().upper()

            if "NOT_CUSTOMER_SUPPORT" in validation_result:
                try:
                    system_prompt = "You are a Customer Support Assistant, an internal business employee. Generate a friendly redirection message."
                    user_prompt = f"User input: '{state.input[:200]}'\nYou are a Customer Support Assistant. Politely explain this is outside your customer support expertise (especially if it's web design, coding, database, integrations, automation, or implementation). You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Suggest what you CAN do (FAQs, replies, summaries, email drafts). Use Australian spelling."
                    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]
                    response = await self._chat_with_retry(messages, max_tokens=150)
                    clarification_message = response["content"].strip()
                except Exception:
                    clarification_message = "I specialise in customer support tasks like FAQs, replies, summaries, and email drafts. I cannot help with web design, coding, database setup, integrations, automation, or actually building things. This request seems outside my scope. How can I help you with your customer support instead?"
                
                # Add inspiration to the message
                clarification_message += get_inspiration("customer_support_assistant")

                # Reset task-specific fields on irrelevant input
                state.topic = None
                state.ticket_history = None
                state.policy_documents = None
                state.task_type = None
                state.output_content = None

                state.clarification_needed = True
                state.missing_fields = ["customer_support_task"]
                state.clarification_message = clarification_message
                state.status = Status.CLARIFYING
                # Add clarification message to history for future context
                if clarification_message:
                    state.history.append({"role": "assistant", "content": clarification_message})
                return state

            # Extraction
            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            response = await self._chat_with_retry([{"role": "user", "content": user_prompt}], max_tokens=250)
            extraction_result = response["content"].strip()

            topic = None
            ticket_history = None
            policy_documents = None
            extracted_task_type = None

            for line in extraction_result.split("\n"):
                line = line.strip()
                if line.startswith("topic:"):
                    val = line.split(":", 1)[1].strip()
                    if val.lower() != "null" and val: topic = val
                elif line.startswith("ticket_history:"):
                    val = line.split(":", 1)[1].strip()
                    if val.lower() != "null" and val: ticket_history = val
                elif line.startswith("policy_documents:"):
                    val = line.split(":", 1)[1].strip()
                    if val.lower() != "null" and val: policy_documents = val
                elif line.startswith("task_type:"):
                    val = line.split(":", 1)[1].strip().lower()
                    if val in ["faq", "reply", "summary", "email"]:
                        extracted_task_type = TaskType(val)

            # Smart Fallback: Use existing state if extraction missed it
            if not topic and state.topic:
                topic = state.topic
            if not ticket_history and state.ticket_history:
                ticket_history = state.ticket_history
            if not policy_documents and state.policy_documents:
                policy_documents = state.policy_documents
            if not extracted_task_type and state.task_type:
                extracted_task_type = state.task_type

            # SMART FALLBACK: Check Brain AI context for product_info if topic is missing
            if not topic:
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    topic = f"{state.business_name} support"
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

            # Smart Clarification Logic (similar to Social Media Manager)
            has_context = topic or ticket_history
            
            # Case 1: Neither context nor task → ask for both
            if not has_context and not extracted_task_type:
                clarification_message = (
                    "I'd love to help! Could you tell me what you'd like me to do "
                    "(create an FAQ, draft a reply, summarize a ticket, or draft an email) "
                    "and what topic or ticket it's about?"
                )
                state.clarification_needed = True
                state.missing_fields = ["context", "task_type"]
                state.clarification_message = clarification_message
                state.status = Status.CLARIFYING
                # Add clarification message to history for future context
                if clarification_message:
                    state.history.append({"role": "assistant", "content": clarification_message})
                return state
            
            # Case 2: Has task, missing context
            elif not has_context and extracted_task_type:
                task_name = extracted_task_type.value
                clarification_message = (
                    f"I'd be happy to create {task_name} for you! "
                    f"What topic or ticket should it focus on?"
                )
                state.task_type = extracted_task_type
                state.clarification_needed = True
                state.missing_fields = ["context"]
                state.clarification_message = clarification_message
                state.status = Status.CLARIFYING
                # Add clarification message to history for future context
                if clarification_message:
                    state.history.append({"role": "assistant", "content": clarification_message})
                return state
            
            # Case 3: Has context, missing task → ask which task
            elif has_context and not extracted_task_type:
                context_preview = topic or (ticket_history[:50] if ticket_history else "this")
                clarification_message = (
                    f"I can help with '{context_preview}'. "
                    f"Would you like me to create an FAQ, draft a reply, summarize the ticket, or draft an email?"
                )
                state.topic = topic
                state.ticket_history = ticket_history
                state.policy_documents = policy_documents
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = clarification_message
                state.status = Status.CLARIFYING
                # Add clarification message to history for future context
                if clarification_message:
                    state.history.append({"role": "assistant", "content": clarification_message})
                return state
            
            # Case 4: Has both context AND task → proceed
            else:
                state.topic = topic
                state.ticket_history = ticket_history
                state.policy_documents = policy_documents
                state.task_type = extracted_task_type
                state.input_extracted = True
                state.status = Status.PROCESSING
                return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Extraction failed: {e}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    async def _determine_task_type(self, state: CustomerSupportState) -> CustomerSupportState:
        """Determine task type(s) - supports multiple task types."""
        # Early return if task type is already set (e.g., from a previous turn)
        if state.task_type:
            logger.info(f"Task type already set to {state.task_type}, skipping inference")
            return state

        try:
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            response = await self._chat_with_retry([{"role": "user", "content": user_prompt}], max_tokens=100)
            inferred = response["content"].strip().lower()
            
            valid_task_types = ["faq", "reply", "summary", "email"]
            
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
            
            if not detected_tasks:
                state.task_type = None
                state.inferred_task_type = None
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = "I couldn't determine the specific task type. Please specify if you need an FAQ, Reply, Summary, or Email."
                # Add clarification message to history for future context
                if state.clarification_message:
                    state.history.append({"role": "assistant", "content": state.clarification_message})
                return state

            # Store task type(s)
            if len(detected_tasks) == 1:
                # Single task type
                state.task_type = TaskType(detected_tasks[0])
                state.inferred_task_type = TaskType(detected_tasks[0])
                state.multiple_task_types = None
            else:
                # Multiple task types
                state.task_type = TaskType(detected_tasks[0])  # Primary task for backward compatibility
                state.inferred_task_type = TaskType(detected_tasks[0])
                state.multiple_task_types = detected_tasks
            
            return state
        except Exception:
            state.task_type = None
            state.inferred_task_type = None
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            return state

    async def _process_customer_support_task(self, state: CustomerSupportState) -> CustomerSupportState:
        """Generate final output - supports single or multiple task types."""
        try:
            # Check if multiple task types were detected
            if state.multiple_task_types and len(state.multiple_task_types) > 1:
                # Use multi-task prompt builder
                system_prompt = prompts.build_system_prompt(
                    business_name=state.business_name,
                    business_context=state.business_context
                )
                user_prompt = prompts.build_multi_task_support_prompt(
                    task_types=state.multiple_task_types,
                    topic=state.topic or "",
                    ticket_history=state.ticket_history,
                    policy_documents=state.policy_documents,
                    business_name=state.business_name,
                    business_context=state.business_context
                )
            else:
                # Single task type (existing logic)
                task_type = state.task_type or state.inferred_task_type or TaskType.REPLY
                system_prompt = prompts.build_system_prompt(
                    business_name=state.business_name,
                    business_context=state.business_context
                )
                user_prompt = prompts.build_customer_support_analysis_prompt(
                    task_type=str(task_type),
                    topic=state.topic or "",
                    ticket_history=state.ticket_history,
                    policy_documents=state.policy_documents,
                    business_name=state.business_name,
                    business_context=state.business_context
                )
            
            messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]
            response = await self._chat_with_retry(messages)
            output_content = response["content"].strip()
            state.output_content = output_content
            state.status = Status.COMPLETED
            # Add assistant response to history for future context
            if output_content:
                state.history.append({"role": "assistant", "content": output_content})
            return state
        except Exception as e:
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating content."
            return state

    async def _request_clarification(self, state: CustomerSupportState) -> CustomerSupportState:
        """Final clarification fallback."""
        clarification_message = state.clarification_message
        if not clarification_message and state.missing_fields:
            clarification_message = f"I need more information about: {', '.join(state.missing_fields)}."
            state.clarification_message = clarification_message
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state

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

    def _state_to_response(self, state: CustomerSupportState) -> dict:
        return {
            "status": state.status,
            "task_type": str(state.task_type) if state.task_type else None,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
        }

    def _error_response(self, req_id: str, msg: str, err_type: str) -> dict:
        return {"status": Status.ERROR, "error_message": msg, "error_type": err_type, "request_id": req_id}

    def _route_after_validation(self, state: CustomerSupportState) -> str:
        return "clarify" if state.clarification_needed else "extract"

    def _route_after_extraction(self, state: CustomerSupportState) -> str:
        """Route after extraction: clarify or determine_task."""
        if state.clarification_needed:
            return "clarify"
        else:
            return "determine_task"

    def _route_after_determination(self, state: CustomerSupportState) -> str:
        """Route after determination: clarify or process."""
        if state.clarification_needed:
            return "clarify"
        else:
            return "process"
