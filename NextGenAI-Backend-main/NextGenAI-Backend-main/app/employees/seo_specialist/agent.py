"""
SEO Specialist Agent - LangGraph implementation.

Supports topic-based SEO research and strategy generation.
"""

from __future__ import annotations

import logging
import os
import re
import threading
import uuid
import unicodedata
from contextvars import ContextVar
from typing import Optional, Literal, List, TypedDict, Dict, Any
from pydantic import ValidationError

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.seo_specialist import prompts
from app.employees.seo_specialist.schemas import (
    Status,
    TaskType,
    SEOSpecialistState,
    SEOSpecialistInput,
    MAX_INPUT_LENGTH,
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
    "seo", "keyword", "keywords", "optimization", "strategy", "content plan",
    "technical seo", "audit", "ranking", "search engine"
]

GENERIC_TOPICS = [
    "topic", "issue", "problem", "request",
    "website", "platform", "site", "content",
    "this topic", "the topic", "this issue", "the issue",
    "my problem", "the problem", "something", "anything",
    "this website", "the website", "my site", "the site"
]

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Constants
REDACTED_PLACEHOLDER = "[REDACTED]"
MAX_EXTRACTION_LENGTH = 10000  # Maximum content length for regex extraction (DoS protection)
MAX_EXTRACTED_FIELD_LENGTH = 500  # Maximum length for extracted fields (website_or_topic, target_market, region)
PROMPT_INJECTION_THRESHOLD = 2  # Number of injection patterns that trigger rejection

# Token limit configuration (0 = disabled, >0 = enabled)
# Set via environment variable: SEO_MAX_TOKENS_PER_REQUEST
MAX_TOKENS_PER_REQUEST = int(os.getenv("SEO_MAX_TOKENS_PER_REQUEST", "0"))
if MAX_TOKENS_PER_REQUEST < 0:
    raise ValueError("SEO_MAX_TOKENS_PER_REQUEST must be >= 0")

# Pre-compiled regex patterns for prompt injection detection (performance optimization)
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

# TypedDict for response structure
class SEOSpecialistResponse(TypedDict, total=False):
    """Typed response structure for SEO Specialist agent."""
    status: str
    output_content: Optional[str]
    clarification_message: Optional[str]
    missing_fields: Optional[List[str]]
    error_message: Optional[str]
    error_type: Optional[str]  # Error type for debugging
    request_id: Optional[str]  # Correlation ID for tracing

# Standardized error messages
ERROR_MESSAGES = {
    "validation": "Please provide valid input. Input must be between 10 and 50,000 characters.",
    "processing": "An error occurred while processing your request. Please try again.",
    "llm_failure": "Unable to process request. Please try again later.",
    "extraction": "An error occurred while extracting input details.",
    "task_inference": "An error occurred while determining task type.",
    "seo_analysis": "An error occurred while generating the SEO strategy.",
}


class SEOSpecialistAgent:
    """LangGraph-powered SEO Specialist agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize SEO Specialist Agent.

        Args:
            client: Optional GPTClient instance (for dependency injection/testing).
                   If not provided, creates a new GPTClient instance.
        """
        self.client = client or GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self._graph: Optional[Any] = None  # Lazy initialization
        self._graph_lock = threading.Lock()  # Thread-safety for graph initialization

    @property
    def graph(self) -> Any:
        """Lazy initialization of LangGraph workflow with thread-safety."""
        if self._graph is None:
            with self._graph_lock:
                # Double-check pattern to avoid race condition
                if self._graph is None:
                    self._graph = self._build_graph().compile(checkpointer=self.shared_memory)
        return self._graph

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> SEOSpecialistResponse:
        """
        Process a SEO analysis request with comprehensive error handling.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                  Examples:
                  - "SEO strategy for digital marketing agency"
                  - "Keywords for online courses"
                  - "Content plan for fitness blog targeting Australia"
                - OR "prompt" (alias for input, chat-style)

        Returns:
            Plain dict with status, output_content, and any clarifications/errors.
            Always returns a dict, never raises exceptions.
        """
        # Generate correlation ID for request tracing
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing request")
        
        try:
            # Validate inputs is a dict
            if not isinstance(inputs, dict):
                logger.error(f"[req_id={req_id}] Invalid input type: {type(inputs)}")
                return self._error_response(
                    req_id, "Invalid input: expected dict", "TypeError"
                )
            
            # Validate inputs is not empty
            if not inputs:
                logger.error(f"[req_id={req_id}] Empty input provided")
                return self._error_response(
                    req_id, "Empty input provided", "ValueError"
                )
            
            # Allow alias "prompt" as input key (chat-style input)
            if "input" not in inputs and "prompt" in inputs:
                if not isinstance(inputs["prompt"], str):
                    logger.error(f"[req_id={req_id}] Invalid prompt type: {type(inputs['prompt'])}")
                    return self._error_response(
                        req_id, "Invalid prompt type: expected string", "TypeError"
                    )
                inputs = dict(inputs)
                inputs["input"] = inputs.pop("prompt")

            # Early input length validation
            if "input" in inputs and isinstance(inputs["input"], str):
                if len(inputs["input"]) > MAX_INPUT_LENGTH:
                    logger.warning(f"[req_id={req_id}] Input too long: {len(inputs['input'])} > {MAX_INPUT_LENGTH}")
                    return {
                        "status": "error",
                        "error_message": f"Input too long (max {MAX_INPUT_LENGTH} characters).",
                        "error_type": "ValueError",
                        "request_id": req_id,
                        "output_content": None,
                        "clarification_message": None,
                        "missing_fields": [],
                    }
                
                # Sanitize input before validation
                inputs["input"] = self._sanitize_input(inputs["input"])

            # Validate input using Pydantic model
            validated = SEOSpecialistInput(**inputs)

            # Configure thread for LangGraph memory with agent-specific thread_id to prevent state leakage
            agent_specific_thread_id = f"{validated.session_id}_seo_specialist"
            run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
            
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
            
            # Prepare state data with history
            state_data = validated.model_dump()
            state_data["history"] = updated_history
            
            # CRITICAL: Remove task_type and inferred_task_type to prevent state leakage from other agents
            state_data.pop("task_type", None)
            state_data.pop("inferred_task_type", None)
            
            result = self.graph.invoke(state_data, config=run_config)
            # LangGraph may return a dict; normalize to model
            if isinstance(result, dict):
                result_state = SEOSpecialistState.model_validate(result)
            else:
                result_state = result
            response = self._state_to_response(result_state)
            response["request_id"] = req_id
            return response
            
        except ValidationError as e:
            logger.error(f"[req_id={req_id}] Validation error: {e}")
            return self._error_response(req_id, ERROR_MESSAGES["validation"], "ValidationError")
        except ValueError as e:
            # Catch ValueError from _sanitize_input (e.g., too long, too short, suspicious patterns)
            logger.error(f"[req_id={req_id}] Input validation error: {e}")
            error_msg = str(e) if ("too long" in str(e).lower() or "too short" in str(e).lower() or "suspicious" in str(e).lower()) else ERROR_MESSAGES["validation"]
            return self._error_response(req_id, error_msg, "ValueError")
        except Exception as e:
            # Sanitize error message to avoid leaking internal details
            error_type = type(e).__name__
            error_msg = str(e)[:200] if len(str(e)) > 200 else str(e)  # Truncate long messages
            logger.error(
                f"[req_id={req_id}] Unexpected error: {error_type} - {error_msg}",
                exc_info=logger.isEnabledFor(logging.DEBUG)  # Only full traceback in debug mode
            )
            return self._error_response(req_id, ERROR_MESSAGES["processing"], error_type)

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(SEOSpecialistState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_seo_analysis", self._process_seo_analysis)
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
    


        # After determining task type, route based on outcome
        graph.add_conditional_edges(
            "determine_task_type",
            self._route_after_determination,
            {
                "clarify": "request_clarification",
                "process": "process_seo_analysis",
            },
        )

        # After processing, route based on success/error
        graph.add_conditional_edges(
            "process_seo_analysis",
            self._route_after_process,
            {
                "format": "format_output",
                "error": "handle_error",
            },
        )

        return graph
    
    def _route_after_determination(self, state: SEOSpecialistState) -> Literal["clarify", "process"]:
        """Route after determination: clarification or processing."""
        if state.clarification_needed:
            return "clarify"
        return "process"

    # ------------------------------------------------------------------ #
    # Input sanitization
    # ------------------------------------------------------------------ #
    def _sanitize_input(self, content: str) -> str:
        """
        Sanitize input to prevent prompt injection and normalize text.
        
        Args:
            content: Raw input string
            
        Returns:
            Sanitized input string
            
        Raises:
            ValueError: If input is too long or contains dangerous patterns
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

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: SEOSpecialistState) -> SEOSpecialistState:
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
                    f"Hello! I'm your SEO Specialist, ready to help with keyword research, SEO content planning, and website optimization. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                try:
                    system_prompt = "You are an SEO Specialist, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are an SEO Specialist. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their SEO request. "
                        f"Mention examples: keyword research, content planning, website optimization. "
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
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As SEO Specialist, ask what they need help with (keywords, optimization). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'm ready to help with your SEO needs! I can assist with keyword research, SEO content planning, and website optimization. What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("seo_specialist")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.website_or_topic = None
            state.target_market = None
            state.region = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.status = Status.PROCESSING
        return state

    def _extract_input_details(self, state: SEOSpecialistState) -> SEOSpecialistState:
        """
        Extract topic, target_market, and region from natural language input.

        Uses LLM to parse the input and extract structured information.
        First validates if input is SEO-related.
        """
        # Always run extraction to catch follow-up information
        try:
            # TINY validation call - no system prompt needed
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_messages = [
                {"role": "user", "content": validation_prompt},
            ]
            
            validation_response = self.client.chat(validation_messages)
            validation_result = validation_response["content"].strip().upper()
            
            # Check if input is NOT SEO-related
            if "NOT_SEO" in validation_result or "NOT SEO" in validation_result:
                state.clarification_needed = True
                state.missing_fields = ["seo_task"]
                # Generate context-aware clarification message using LLM
                try:
                    system_prompt = "You are an SEO Specialist, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n\n"
                        f"You are an SEO Specialist. The user's request appears to be outside your capabilities. "
                        f"You specialise in: keyword research, SEO content planning, website optimization, technical SEO, and complete SEO strategies. "
                        f"You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                        f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what the user asked for\n"
                        f"2. Politely explains that this is outside your capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                        f"3. Suggests what you can help with instead (keyword research, SEO content planning, website optimization)\n"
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
                            {"role": "user", "content": f"User asked: '{state.input[:100] if state.input else 'something'}'. As an SEO Specialist, politely explain this is outside your capabilities and suggest SEO help instead. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=120)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I understand you're asking about '{state.input[:50] if state.input else 'that'}', but that's outside my capabilities. "
                            f"I'm an SEO Specialist and can help with keyword research, SEO content planning, and website optimization. "
                            f"Please provide an SEO-related request."
                        )
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("seo_specialist")

                # Reset task-specific fields on irrelevant input
                state.website_or_topic = None
                state.target_market = None
                state.region = None
                state.task_type = None
                state.output_content = None

                state.status = Status.CLARIFYING
                return state
            
            # TINY extraction call - no system prompt needed
            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages)
            extraction_result = response["content"].strip()

            # --- PERSIST TASK TYPE ---
            # Save detected task type immediately so it survives clarification loops
            # Check for task keywords in input
            input_lower = state.input.lower()
            detected_task = None
            for task_type in TaskType:
                if task_type.value in input_lower or task_type.value.replace("_", " ") in input_lower:
                    detected_task = task_type
                    break
            
            if detected_task:
                state.task_type = detected_task
                state.inferred_task_type = detected_task

            # Parse the extraction result with improved robustness
            website_or_topic = None
            target_market = None
            region = None

            # Generic placeholder patterns that should be treated as null
            generic_topic_patterns = [
                "this platform", "the platform", "this website", "the website", 
                "my site", "the site", "this site", "my website", "the platform",
                "platform", "website", "site", "this", "that"
            ]

            # Limit extraction result length to prevent DoS
            if len(extraction_result) > MAX_EXTRACTION_LENGTH:
                extraction_result = extraction_result[:MAX_EXTRACTION_LENGTH]
                logger.warning(f"[req_id={request_id.get() or 'N/A'}] Extraction result truncated to {MAX_EXTRACTION_LENGTH} characters")

            for line in extraction_result.split("\n"):
                line = line.strip()
                if not line:
                    continue
                
                # More robust parsing with error handling
                try:
                    if line.lower().startswith("website_or_topic:"):
                        value = line.split(":", 1)[1].strip() if ":" in line else ""
                        value_lower = value.lower()
                        # Check if value is null or a generic placeholder
                        if (value.lower() not in ("null", "none", "n/a", "") and value and
                            not any(pattern in value_lower for pattern in generic_topic_patterns)):
                            # Apply size limit to extracted field
                            website_or_topic = value[:MAX_EXTRACTED_FIELD_LENGTH] if len(value) > MAX_EXTRACTED_FIELD_LENGTH else value
                            if len(value) > MAX_EXTRACTED_FIELD_LENGTH:
                                logger.warning(f"[req_id={request_id.get() or 'N/A'}] website_or_topic truncated to {MAX_EXTRACTED_FIELD_LENGTH} characters")
                    elif line.lower().startswith("target_market:"):
                        value = line.split(":", 1)[1].strip() if ":" in line else ""
                        if value.lower() not in ("null", "none", "n/a", "") and value:
                            target_market = value[:MAX_EXTRACTED_FIELD_LENGTH] if len(value) > MAX_EXTRACTED_FIELD_LENGTH else value
                            if len(value) > MAX_EXTRACTED_FIELD_LENGTH:
                                logger.warning(f"[req_id={request_id.get() or 'N/A'}] target_market truncated to {MAX_EXTRACTED_FIELD_LENGTH} characters")
                    elif line.lower().startswith("region:"):
                        value = line.split(":", 1)[1].strip() if ":" in line else ""
                        if value.lower() not in ("null", "none", "n/a", "") and value:
                            region = value[:MAX_EXTRACTED_FIELD_LENGTH] if len(value) > MAX_EXTRACTED_FIELD_LENGTH else value
                            if len(value) > MAX_EXTRACTED_FIELD_LENGTH:
                                logger.warning(f"[req_id={request_id.get() or 'N/A'}] region truncated to {MAX_EXTRACTED_FIELD_LENGTH} characters")
                except (IndexError, AttributeError) as e:
                    # Skip malformed lines
                    logger.debug(f"[req_id={request_id.get() or 'N/A'}] Skipping malformed extraction line: {line[:50]}")

            # STRICT VALIDATION (Match Email Marketer approach)
            if not self._is_valid_topic(website_or_topic):
                website_or_topic = None

            # SMART FALLBACK: Check Brain AI context for product_info if website_or_topic is missing
            if not website_or_topic:
                if state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    # Combine product_info with product_details if available
                    if product_details:
                        website_or_topic = f"{product_info} ({product_details})"
                    else:
                        website_or_topic = product_info
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using product_info from Brain AI context: {website_or_topic}")

            if not website_or_topic:
                state.clarification_needed = True
                state.missing_fields = ["website_or_topic"]
                # Generate LLM-based clarification message
                try:
                    system_prompt = "You are an SEO Specialist, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing field: website_or_topic\n\n"
                        f"You are an SEO Specialist. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request for SEO analysis\n"
                        f"2. Clearly explains what specific information is needed (website URL or specific topic to analyze)\n"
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
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As SEO Specialist, ask which website or topic to analyze. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'd be happy to help with SEO analysis! To provide accurate recommendations, I need to know which specific website, "
                            "platform, or topic you'd like me to analyze. For example: 'digital marketing agency', 'https://example.com', or 'online courses'."
                        )
                state.status = Status.CLARIFYING
                return state

            # Store extracted values (already validated and truncated above)
            state.website_or_topic = website_or_topic
            state.target_market = target_market
            state.region = region
            state.status = Status.PROCESSING
            return state

        except Exception as e:
            req_id = request_id.get() or "N/A"
            # Sanitize error message to avoid leaking internal details
            error_msg = str(e)[:200] if len(str(e)) > 200 else str(e)
            logger.error(f"[req_id={req_id}] Input extraction failed: {error_msg}")
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["extraction"]
            return state

    def _determine_task_type(self, state: SEOSpecialistState) -> SEOSpecialistState:
        """
        Automatically determine task type(s) from user's input.
        IMPROVED: Now supports multiple task types (e.g., "keywords and content plan").

        Uses LLM call for classification.
        """
        try:
            # Classification prompt - no system prompt needed
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=100)  # Increased for comma-separated responses
            inferred = response["content"].strip().lower()

            # Auto-generate from enum instead of hardcoded list
            valid_task_types = [task_type.value for task_type in TaskType]
            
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

            # Default to clarification if inference is unclear
            if not detected_tasks:
                # --- PRESERVE HISTORY ---
                # If we already have a valid task type from previous turns, KEEP IT.
                if state.task_type:
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Inferred task '{inferred}' invalid, but keeping existing task '{state.task_type}'")
                    state.clarification_needed = False
                    state.status = Status.PROCESSING
                    return state

                req_id = request_id.get() or "N/A"
                logger.info(f"[req_id={req_id}] Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the specific task type from your input. "
                    "Please specify if you need Keyword Research, a Content Plan, SEO Optimization, or a Full Strategy."
                )
                return state

            # Store task type(s)
            if len(detected_tasks) == 1:
                # Single task type
                try:
                    state.task_type = TaskType(detected_tasks[0])
                except ValueError:
                    req_id = request_id.get() or "N/A"
                    logger.warning(f"[req_id={req_id}] Invalid task type '{detected_tasks[0]}', defaulting to clarification")
                    state.clarification_needed = True
                    state.missing_fields = ["task_type"]
                    state.clarification_message = "I couldn't identify the task type. Please specify your SEO request."
                    return state
                state.inferred_task_type = state.task_type
                state.multiple_task_types = None
                req_id = request_id.get() or "N/A"
                logger.info(f"[req_id={req_id}] Auto-detected single task type: {detected_tasks[0]}")
            else:
                # Multiple task types
                try:
                    state.task_type = TaskType(detected_tasks[0])  # Primary task for backward compatibility
                except ValueError:
                    # If first task is invalid, try to find a valid one
                    valid_first = None
                    for task in detected_tasks:
                        try:
                            TaskType(task)
                            valid_first = task
                            break
                        except ValueError:
                            continue
                    if valid_first:
                        state.task_type = TaskType(valid_first)
                    else:
                        req_id = request_id.get() or "N/A"
                        logger.warning(f"[req_id={req_id}] No valid task type found, defaulting to clarification")
                        state.clarification_needed = True
                        state.missing_fields = ["task_type"]
                        state.clarification_message = "I couldn't identify the task type. Please specify your SEO request."
                        return state
                state.inferred_task_type = state.task_type
                state.multiple_task_types = detected_tasks
                req_id = request_id.get() or "N/A"
                logger.info(f"[req_id={req_id}] Auto-detected multiple task types: {detected_tasks}")
            
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            req_id = request_id.get() or "N/A"
            # Sanitize error message to avoid leaking internal details
            error_msg = str(e)[:200] if len(str(e)) > 200 else str(e)
            logger.error(f"[req_id={req_id}] Task type inference failed: {error_msg}")
            # On error, ask for clarification instead of defaulting
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.status = Status.CLARIFYING
            return state

    def _process_seo_analysis(self, state: SEOSpecialistState) -> SEOSpecialistState:
        """
        Generate SEO strategy using LLM based on task type(s).
        IMPROVED: Supports single or multiple task types and Brain AI context.

        Uses topic-based analysis from the provided SEO request.
        """
        try:
            # Get Brain AI context from state (shared across all agents)
            business_name = state.business_name
            business_context = state.business_context
            
            # Check if multiple task types were detected
            if state.multiple_task_types and len(state.multiple_task_types) > 1:
                # Use multi-task prompt builder
                system_prompt = prompts.build_system_prompt(business_name=business_name, business_context=business_context)
                user_prompt = prompts.build_multi_task_seo_prompt(
                    task_types=state.multiple_task_types,
                    website_or_topic=state.website_or_topic or "",
                    target_market=state.target_market,
                    region=state.region,
                    business_name=business_name,
                    business_context=business_context,
                )
                req_id = request_id.get() or "N/A"
                logger.info(f"[req_id={req_id}] Using multi-task prompt for: {state.multiple_task_types}")
            else:
                # Single task type (existing logic)
                task_type = state.task_type or state.inferred_task_type
                if not task_type:
                    # If no task type is set, default to full_strategy
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] No task type set, defaulting to full_strategy")
                    task_type = TaskType.FULL_STRATEGY
                    task_type_str = TaskType.FULL_STRATEGY.value
                else:
                    # Normalize task_type to string
                    if isinstance(task_type, TaskType):
                        task_type_str = task_type.value
                    else:
                        task_type_str = str(task_type)

                system_prompt = prompts.build_system_prompt(business_name=business_name, business_context=business_context)
                user_prompt = prompts.build_seo_analysis_prompt(
                    website_or_topic=state.website_or_topic or "",
                    target_market=state.target_market,
                    region=state.region,
                    task_type=task_type_str,
                    business_name=business_name,
                    business_context=business_context,
                )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages)
            state.output_content = response["content"].strip()
            
            # Track token usage
            req_id = request_id.get() or "N/A"
            if "usage" in response:
                usage = response["usage"]
                total_tokens = usage.get("total_tokens", 0)
                prompt_tokens = usage.get("prompt_tokens", 0)
                completion_tokens = usage.get("completion_tokens", 0)
                
                logger.info(
                    f"[req_id={req_id}] Token usage - "
                    f"Total: {total_tokens:,}, "
                    f"Prompt: {prompt_tokens:,}, "
                    f"Completion: {completion_tokens:,}"
                )
                
                # Check token limit if enabled
                if MAX_TOKENS_PER_REQUEST > 0 and total_tokens > MAX_TOKENS_PER_REQUEST:
                    logger.warning(
                        f"[req_id={req_id}] Token limit exceeded: "
                        f"{total_tokens:,} > {MAX_TOKENS_PER_REQUEST:,}"
                    )
                    state.status = Status.ERROR
                    state.error_message = (
                        f"Request exceeds token limit ({MAX_TOKENS_PER_REQUEST:,} tokens). "
                        f"Please reduce input size. Used: {total_tokens:,} tokens."
                    )
                    return state
            
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            req_id = request_id.get() or "N/A"
            # Sanitize error message to avoid leaking internal details
            error_msg = str(e)[:200] if len(str(e)) > 200 else str(e)
            logger.error(f"[req_id={req_id}] SEO analysis processing failed: {error_msg}")
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["seo_analysis"]
            return state

    def _format_output(self, state: SEOSpecialistState) -> SEOSpecialistState:
        """Finalize output and set completion status."""
        state.status = Status.COMPLETED
        # Add assistant response to history for future context
        if state.output_content:
            state.history.append({"role": "assistant", "content": state.output_content})
        return state

    def _request_clarification(self, state: SEOSpecialistState) -> SEOSpecialistState:
        """Request clarification from user for missing information with nested fallbacks."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            try:
                system_prompt = "You are an SEO Specialist, an internal business employee. Generate clear, friendly clarification messages."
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
                    messages = [{"role": "user", "content": f"As SEO Specialist, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = f"I need more information: {', '.join([f.replace('_', ' ') for f in state.missing_fields])}."
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state

    # ------------------------------------------------------------------ #
    # Validation Helpers (Strict Clarification - Match Email Marketer)
    # ------------------------------------------------------------------ #
    def _is_valid_topic(self, topic: str) -> bool:
        """Check if topic/website/platform is specific enough."""
        if not topic or len(topic) < 3:
            return False
        
        topic_lower = topic.lower().strip()
        if topic_lower in TASK_TYPE_KEYWORDS or topic_lower in GENERIC_TOPICS:
            return False
        
        return True

    def _handle_error(self, state: SEOSpecialistState) -> SEOSpecialistState:
        """Handle errors gracefully."""
        if not state.error_message:
            state.error_message = ERROR_MESSAGES["processing"]
        state.status = Status.ERROR
        return state

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: SEOSpecialistState) -> SEOSpecialistResponse:
        """
        Convert state to a plain dict response.

        Returns keys:
        - status
        - output_content
        - clarification_message
        - missing_fields
        - error_message
        - request_id (added in process method)
        """
        return {
            "status": state.status,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
        }

    @staticmethod
    def _error_response(
        request_id: str,
        error_message: str,
        error_type: str
    ) -> SEOSpecialistResponse:
        """
        Create standardized error response.

        Args:
            request_id: Correlation ID for tracing
            error_message: User-friendly error message
            error_type: Type of error for debugging

        Returns:
            Standardized error response dictionary
        """
        return {
            "status": "error",
            "error_message": error_message,
            "error_type": error_type,
            "request_id": request_id,
            "output_content": None,
            "clarification_message": None,
            "missing_fields": [],
        }

    def _create_clarification_state(self, input_value: str, missing_fields: list[str], user_id: str = "default", session_id: str = "default") -> SEOSpecialistState:
        """
        Create a minimal state object for clarification flow.
        
        Args:
            input_value: User input (can be empty string).
            missing_fields: List of missing field names.
            user_id: User ID.
            session_id: Session ID.
            
        Returns:
            SEOSpecialistState object configured for clarification.
        """
        return SEOSpecialistState(
            input=input_value or "",
            session_id=session_id,
            user_id=user_id,
            history=[],
            clarification_needed=True,
            missing_fields=missing_fields,
            status=Status.CLARIFYING,
        )

    def _route_to_clarification(self, state: SEOSpecialistState, req_id: str) -> SEOSpecialistResponse:
        """
        Route a state through the graph to generate clarification message.
        
        Args:
            state: State object configured for clarification.
            req_id: Request ID.
            
        Returns:
            SEOSpecialistResponse with clarification message.
        """
        agent_specific_thread_id = f"{state.session_id}_seo_specialist"
        run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
        
        # Route directly to clarification node by invoking with clarification_needed=True
        result = self.graph.invoke(state.model_dump(), config=run_config)
        
        if isinstance(result, dict):
            result_state = SEOSpecialistState.model_validate(result)
        else:
            result_state = result
        
        response = self._state_to_response(result_state)
        response["request_id"] = req_id
        return response

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(state: SEOSpecialistState) -> Literal["clarify", "extract"]:
        """Route after validation."""
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(state: SEOSpecialistState) -> Literal["clarify", "determine_task"]:
        """Route after extracting input details."""
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"


    @staticmethod
    def _route_after_process(state: SEOSpecialistState) -> Literal["format", "error"]:
        """Route after processing based on status."""
        if state.status == Status.ERROR:
            return "error"
        return "format"

