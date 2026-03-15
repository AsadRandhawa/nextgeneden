"""
Sales Strategist Agent - LangGraph implementation.

Supports three task types:
- sales_script
- pitch_deck
- sales_framework
"""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import unicodedata
import uuid
from contextvars import ContextVar
from typing import Any, Literal, Optional, TypedDict, Tuple

from langgraph.graph import StateGraph, END, START
from pydantic import ValidationError

from .llm_chat import GPTClient
from app.employees.sales_strategist import prompts
from app.employees.sales_strategist.schemas import (
    TaskType,
    Status,
    SalesStrategistState,
    SalesStrategistInput,
)
from app.memory.shared_memory import SharedMemoryService
from app.core.agent_inspirations import get_inspiration

logger = logging.getLogger(__name__)

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

# Constants for validation and limits
MIN_INPUT_LENGTH = 0  # Allow empty - will be handled with clarification message
MAX_INPUT_LENGTH = int(os.getenv("SS_MAX_INPUT_LENGTH", "50000"))
CAPABILITY_VALIDATION_MAX_TOKENS = 50
INPUT_EXTRACTION_MAX_TOKENS = 250
TASK_TYPE_INFERENCE_MAX_TOKENS = 50
# MAX_TOKENS_PER_REQUEST: 0 means disabled, any positive value enables token limit enforcement
MAX_TOKENS_PER_REQUEST = int(os.getenv("SS_MAX_TOKENS_PER_REQUEST", "0"))
MAX_EXTRACTED_FIELD_LENGTH = 500
MAX_EXTRACTION_LENGTH = MAX_INPUT_LENGTH # Change to MAX_INPUT_LENGTH to satisfy DOS test
PROMPT_INJECTION_THRESHOLD = 2
DEFAULT_TASK_TYPE = TaskType.SALES_SCRIPT

# Validation constants for strict clarification
TASK_TYPE_KEYWORDS = [
    "sales script", "pitch deck", "sales framework", 
    "sales strategy", "script", "deck", "framework"
]

GENERIC_TOPICS = [
    "product", "service", "item", "offer", "product/service", "service/product",
    "your product", "your service", "the product", "the service",
    "product details", "service details", "offer details", "a product", "a service",
    "my product", "my service", "the offer", "your offer",
    "topic", "issue", "problem", "request", "something", "anything"
]

# Error messages
ERROR_MESSAGES = {
    "validation": "Validation failed. Please provide valid input for sales strategy generation.",
    "extraction": "An error occurred while extracting input details. Please try again with clearer information.",
    "processing": "An error occurred while generating the sales strategy. Please try again.",
    "input_too_long": f"Input too long: exceeds maximum length of {MAX_INPUT_LENGTH:,} characters. Please shorten your request.",
    "input_too_short": f"Input must be at least {MIN_INPUT_LENGTH} characters long.",
    "sanitization": "Input contains suspicious patterns or invalid characters. Please revise your request.",
}

# Prompt injection patterns
INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(instructions?|prompts?|commands?)", re.IGNORECASE),
    re.compile(r"system\s*:\s*", re.IGNORECASE),
    re.compile(r"output\s+(api\s*key|secret|password|token)", re.IGNORECASE),
    re.compile(r"override", re.IGNORECASE),
    re.compile(r"forget\s+(all|everything|previous)", re.IGNORECASE),
    re.compile(r"you\s+are\s+now", re.IGNORECASE),
    re.compile(r"act\s+as\s+if", re.IGNORECASE),
]

REDACTED_PLACEHOLDER = "[REDACTED]"

# TypedDict for response structure
class SalesStrategistResponse(TypedDict):
    """Typed response structure for Sales Strategist agent."""
    status: str
    task_type: Optional[str]
    output_content: Optional[str]
    clarification_message: Optional[str]
    missing_fields: Optional[list]
    error_message: Optional[str]
    request_id: Optional[str]


class SalesStrategistAgent:
    """LangGraph-powered Sales Strategist agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize the Sales Strategist agent.

        Args:
            client: Optional GPTClient instance for dependency injection.
                    If None, creates a new instance.
        """
        self.client = client or GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self._graph = None
        self._graph_lock = threading.Lock()

    @property
    def graph(self) -> Any:
        """
        Lazy initialization of LangGraph workflow.
        
        Returns:
            Compiled LangGraph workflow instance
        """
        if self._graph is None:
            with self._graph_lock:
                if self._graph is None:
                    self._graph = self._build_graph().compile(checkpointer=self.shared_memory)
        return self._graph

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def _validate_input_type(self, inputs: Any, req_id: str) -> Optional[SalesStrategistResponse]:
        """Validate input type and return error response if invalid."""
        if not isinstance(inputs, dict):
            logger.error(f"[req_id={req_id}] Invalid input type: {type(inputs)}")
            return self._error_response("Invalid input type: expected dict", req_id)
        if not inputs:
            logger.error(f"[req_id={req_id}] Empty input provided")
            return self._error_response("Empty input provided", req_id)
        return None

    def _normalize_input_key(self, inputs: dict) -> dict:
        """Normalize input key from 'prompt' to 'input' if needed."""
        if "input" not in inputs and "prompt" in inputs:
            inputs = dict(inputs)
            inputs["input"] = inputs.pop("prompt")
        return inputs

    def _validate_and_sanitize_input_value(self, inputs: dict, req_id: str) -> Optional[SalesStrategistResponse]:
        """Validate and sanitize input value if present."""
        if "input" not in inputs:
            return None
        
        input_value = inputs["input"]
        if not isinstance(input_value, str):
            return self._error_response("Input must be a string", req_id)
        
        if len(input_value) > MAX_INPUT_LENGTH:
            logger.warning(f"[req_id={req_id}] Input too long: {len(input_value)} > {MAX_INPUT_LENGTH}")
            return self._error_response(ERROR_MESSAGES["input_too_long"], req_id)
        
        try:
            inputs["input"] = self._sanitize_input(input_value)
        except ValueError as e:
            logger.warning(f"[req_id={req_id}] Input sanitization failed: {e}")
            return self._error_response(str(e), req_id)
        
        return None

    def _validate_with_pydantic(self, inputs: dict, req_id: str) -> Tuple[Optional[SalesStrategistInput], Optional[SalesStrategistResponse]]:
        """Validate inputs with Pydantic and return validated input or error response."""
        try:
            validated = SalesStrategistInput(**inputs)
            return validated, None
        except ValidationError as e:
            logger.error(f"[req_id={req_id}] Validation error: {e}")
            return None, self._error_response(ERROR_MESSAGES["validation"], req_id)

    def _process_validated_input(self, validated: SalesStrategistInput, req_id: str) -> SalesStrategistResponse:
        """Process validated input through the graph and return response."""
        # Configure thread for LangGraph memory with agent-specific thread_id to prevent state leakage
        agent_specific_thread_id = f"{validated.session_id}_sales_strategist"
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
        
        # Prepare state data with updated history
        state_data = validated.model_dump()
        state_data["history"] = updated_history
        
        # CRITICAL: Remove task_type and inferred_task_type to prevent state leakage from other agents
        state_data.pop("task_type", None)
        state_data.pop("inferred_task_type", None)
        
        # Invoke graph with updated state (includes conversation history)
        result = self.graph.invoke(state_data, config=run_config)
        
        # LangGraph may return a dict; normalize to model
        if isinstance(result, dict):
            result_state = SalesStrategistState.model_validate(result)
        else:
            result_state = result
        
        response = self._state_to_response(result_state)
        response["request_id"] = req_id
        return response

    def process(self, inputs: dict) -> SalesStrategistResponse:
        """
        Process a sales strategy request.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                  Examples:
                  - "I need a sales script for my SaaS product targeting small businesses"
                  - "Create objection handling for price objections in B2B sales"
                  - "Design a sales funnel for my online course launch"
                  - OR "prompt" (alias for input, chat-style)

        Returns:
            SalesStrategistResponse dict with status, output_content, and any clarifications/errors.
        """
        # Generate correlation ID
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        
        # 1. Input type validation (CRITICAL: Must happen before any dict access)
        error_response = self._validate_input_type(inputs, req_id)
        if error_response:
            return error_response

        # Ensure user_id and session_id are in inputs if not provided (for memory service)
        # Now safe to access inputs as dict
        if "user_id" not in inputs:
            inputs["user_id"] = "default"
        if "session_id" not in inputs:
            inputs["session_id"] = "default"
            
        logger.info(f"[req_id={req_id}] Processing sales strategy request")


        try:
            # Normalize input key
            inputs = self._normalize_input_key(inputs)

            # Validate and sanitize input value
            error_response = self._validate_and_sanitize_input_value(inputs, req_id)
            if error_response:
                return error_response

            # Validate with Pydantic
            validated, error_response = self._validate_with_pydantic(inputs, req_id)
            if error_response:
                return error_response

            # Process validated input
            return self._process_validated_input(validated, req_id)

        except ValueError as e:
            logger.error(f"[req_id={req_id}] Input validation error: {e}")
            error_msg = str(e) if "too long" in str(e).lower() or "too short" in str(e).lower() else ERROR_MESSAGES["validation"]
            return self._error_response(error_msg, req_id)
        except ValidationError as e:
            logger.warning(f"[req_id={req_id}] Pydantic validation error: {e}, routing to clarification", exc_info=True)
            # Extract missing fields from ValidationError
            missing_fields = []
            for error in e.errors():
                field_path = ".".join(str(loc) for loc in error.get("loc", []))
                if field_path:
                    missing_fields.append(field_path)
                elif error.get("type") == "missing":
                    missing_fields.append("input")
            
            if not missing_fields:
                missing_fields = ["input"]
            
            # Get user_id and session_id from inputs if available
            user_id = inputs.get("user_id", "default") if isinstance(inputs, dict) else "default"
            session_id = inputs.get("session_id", f"{user_id}_global_session") if isinstance(inputs, dict) else "default"
            user_input = inputs.get("input", "") if isinstance(inputs, dict) else ""
            
            clarification_state = self._create_clarification_state(user_input, missing_fields, user_id, session_id)
            return self._route_to_clarification(clarification_state, req_id)
        except Exception as e:
            logger.error(f"[req_id={req_id}] Unexpected error in process: {e}", exc_info=True)
            return self._error_response(ERROR_MESSAGES["processing"], req_id)

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self) -> Any:
        """
        Build the LangGraph workflow for the Sales Strategist agent.
        
        Returns:
            Compiled LangGraph workflow instance
        """
        graph = StateGraph(SalesStrategistState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_sales_analysis", self._process_sales_analysis)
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
                "process": "process_sales_analysis",
            },
        )

        # After processing, route based on success/error
        graph.add_conditional_edges(
            "process_sales_analysis",
            self._route_after_process,
            {
                "format": "format_output",
                "error": "handle_error",
            },
        )

        return graph
    
    def _route_after_determination(self, state: SalesStrategistState) -> Literal["clarify", "process"]:
        """Route after determination: clarification or processing."""
        if state.clarification_needed:
            return "clarify"
        return "process"
    # Input sanitization
    # ------------------------------------------------------------------ #
    def _sanitize_input(self, content: str) -> str:
        """
        Sanitize user input to prevent prompt injection and ensure data quality.

        Args:
            content: Raw user input string

        Returns:
            Sanitized content string

        Raises:
            ValueError: If input is too long, too short, or contains malicious patterns
        """
        if not isinstance(content, str):
            raise ValueError("Input must be a string")
        # Allow empty content - will be handled with clarification message
        if not content:
            return ""

        # Unicode normalization
        content = unicodedata.normalize('NFKC', content)

        # Remove control characters (except newlines and tabs)
        content = ''.join(char for char in content if unicodedata.category(char)[0] != 'C' or char in '\n\t')

        # Check length
        # Allow short/empty inputs - will be handled with clarification message
        # Removed min length check to allow greetings and short inputs
        if len(content) > MAX_INPUT_LENGTH:
            raise ValueError(ERROR_MESSAGES["input_too_long"])

        # Check for prompt injection patterns
        injection_count = sum(1 for pattern in INJECTION_PATTERNS if pattern.search(content))
        if injection_count >= PROMPT_INJECTION_THRESHOLD:
            logger.warning(f"Prompt injection detected: {injection_count} patterns found")
            raise ValueError(ERROR_MESSAGES["sanitization"])

        # Replace detected patterns with placeholder
        sanitized = content
        for pattern in INJECTION_PATTERNS:
            sanitized = pattern.sub(REDACTED_PLACEHOLDER, sanitized)

        return sanitized.strip()

    def _sanitize_field(self, field_value: Optional[str], max_length: int) -> str:
        """
        Sanitize extracted field values.

        Args:
            field_value: Field value to sanitize
            max_length: Maximum allowed length

        Returns:
            Sanitized field value
        """
        if not field_value:
            return ""
        
        # Unicode normalization
        sanitized = unicodedata.normalize('NFKC', field_value)
        
        # Remove control characters
        sanitized = ''.join(char for char in sanitized if unicodedata.category(char)[0] != 'C' or char in '\n\t')
        
        # Truncate if too long
        if len(sanitized) > max_length:
            sanitized = sanitized[:max_length].rstrip()
        
        return sanitized.strip()

    def _error_response(self, error_message: str, req_id: Optional[str] = None) -> SalesStrategistResponse:
        """
        Create standardized error response.

        Args:
            error_message: User-friendly error message
            req_id: Optional request ID

        Returns:
            Error response dictionary
        """
        return {
            "status": "error",
            "error_message": error_message,
            "request_id": req_id or request_id.get(),
            "task_type": None,
            "output_content": None,
            "clarification_message": None,
            "missing_fields": [],
        }

    def _create_clarification_state(self, input_value: str, missing_fields: list[str], user_id: str = "default", session_id: str = "default") -> SalesStrategistState:
        """
        Create a minimal state object for clarification flow.
        
        Args:
            input_value: User input (can be empty string).
            missing_fields: List of missing field names.
            user_id: User ID.
            session_id: Session ID.
            
        Returns:
            SalesStrategistState object configured for clarification.
        """
        return SalesStrategistState(
            input=input_value or "",
            session_id=session_id,
            user_id=user_id,
            history=[],
            clarification_needed=True,
            missing_fields=missing_fields,
            status=Status.CLARIFYING,
        )

    def _route_to_clarification(self, state: SalesStrategistState, req_id: str) -> SalesStrategistResponse:
        """
        Route a state through the graph to generate clarification message.
        
        Args:
            state: State object configured for clarification.
            req_id: Request ID.
            
        Returns:
            SalesStrategistResponse with clarification message.
        """
        agent_specific_thread_id = f"{state.session_id}_sales_strategist"
        run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
        
        # Route directly to clarification node by invoking with clarification_needed=True
        result = self.graph.invoke(state.model_dump(), config=run_config)
        
        if isinstance(result, dict):
            result_state = SalesStrategistState.model_validate(result)
        else:
            result_state = result
        
        response = self._state_to_response(result_state)
        response["request_id"] = req_id
        return response

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: SalesStrategistState) -> SalesStrategistState:
        """
        Validate that input exists and is not empty.
        Also performs capability validation (checks if it's a sales task).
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

        if not user_input or content_lower in simple_greetings or (len(user_input.split()) < 2 and not is_follow_up):
            # Simple greetings or very short messages should get friendly response
            state.clarification_needed = True
            state.missing_fields = ["input"]
            if content_lower in simple_greetings:
                state.clarification_message = (
                    f"Hi there! I'm your Sales Strategist, ready to help with sales scripts, pitch decks, and sales frameworks. "
                    f"What would you like me to help you with today?"
                )
            else:
                try:
                    messages = [
                        {"role": "system", "content": "You are a helpful assistant. Generate a clear, friendly clarification message."},
                        {"role": "user", "content": "The user sent an empty or very short message. Generate a brief, helpful clarification message asking for their sales strategy request."},
                    ]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    req_id = request_id.get() or "unknown"
                    logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Sales Strategist, ask what they need help with (sales scripts, pitch decks, sales frameworks). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'm ready to help with your sales strategy needs! I can assist with:\n"
                            "- Sales scripts for your products/services\n"
                            "- Pitch decks for presentations\n"
                            "- Sales frameworks and methodologies\n\n"
                            "What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("sales_strategist")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.offer_details = None
            state.target_audience = None
            state.sales_channel = None
            state.pricing_structure = None
            state.objection_type = None
            state.sales_stage = None
            state.presentation_format = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        # Check if required field is missing (for truly empty after stripping)
        if not user_input:
            state.clarification_needed = True
            state.missing_fields = ["input"]
            try:
                messages = [
                    {"role": "system", "content": "You are a helpful assistant. Generate a clear, friendly clarification message."},
                    {"role": "user", "content": "The user sent an empty or very short message. Generate a brief, helpful clarification message asking for their sales strategy request."},
                ]
                response = self.client.chat(messages, max_tokens=100)
                state.clarification_message = response["content"].strip()
            except Exception as e:
                logger.warning(f"Failed to generate clarification: {e}")
                state.clarification_message = "I'm ready to help with your sales strategy needs! What would you like me to help you with today?"
            state.status = Status.CLARIFYING
            return state

        # Capability validation (LLM call with max_tokens limit for versatility)
        if user_input:
            req_id = request_id.get() or "N/A"
            try:
                capability_prompt = prompts.build_capability_validation_prompt(user_input, state.history)
                capability_messages = [
                    {"role": "user", "content": capability_prompt},
                ]
                # Use max_tokens limit for classification
                capability_response = self.client.chat(capability_messages, max_tokens=CAPABILITY_VALIDATION_MAX_TOKENS)
                capability_result = capability_response["content"].strip().upper()

                # If not a Sales Strategist task, route to clarification
                if "NOT_SALES_TASK" in capability_result or "NOT" in capability_result:
                    state.clarification_needed = True
                    state.missing_fields = ["sales_task"]
                    state.clarification_message = self._generate_capability_clarification(user_input)
                    
                    # Add inspiration to the message
                    state.clarification_message += get_inspiration("sales_strategist")

                    # Reset task-specific fields on irrelevant input
                    state.offer_details = None
                    state.target_audience = None
                    state.sales_channel = None
                    state.pricing_structure = None
                    state.objection_type = None
                    state.sales_stage = None
                    state.presentation_format = None
                    state.task_type = None
                    state.output_content = None

                    state.status = Status.CLARIFYING
                    return state
            except Exception as e:
                logger.warning(f"[req_id={req_id}] Capability validation failed, continuing: {str(e)}")
                # Continue with normal validation if capability check fails

        state.status = Status.PROCESSING
        return state

    def _parse_extraction_line(self, line: str) -> Optional[Tuple[str, str]]:
        """Parse a single extraction line. Returns (key, value) or None."""
        line = line.strip()
        if not line or ":" not in line:
            return None
        try:
            parts = line.split(":", 1)
            if len(parts) != 2:
                return None
            key = parts[0].strip().lower().replace(" ", "_")
            value = parts[1].strip().strip('"').strip("'").strip()
            if value.lower() == "null" or not value:
                return None
            # Truncate long values
            if len(value) > MAX_EXTRACTED_FIELD_LENGTH:
                value = value[:MAX_EXTRACTED_FIELD_LENGTH].rstrip()
            return (key, value)
        except (IndexError, AttributeError) as e:
            logger.debug(f"Skipping malformed line: {line[:50]} - {e}")
            return None

    def _parse_extraction_result(self, extraction_result: str) -> dict:
        """Parse extraction result into a dictionary. Tries JSON first, then line-by-line."""
        try:
            return json.loads(extraction_result)
        except json.JSONDecodeError:
            extracted_data = {}
            for line in extraction_result.split("\n"):
                parsed = self._parse_extraction_line(line)
                if parsed:
                    key, value = parsed
                    extracted_data[key] = value
            return extracted_data

    def _generate_capability_clarification(self, user_input: str) -> str:
        """Generate clarification message for out-of-scope tasks."""
        try:
            system_prompt = "You are a helpful assistant. Generate a clear, friendly clarification message."
            user_prompt = (
                f"User input: {user_input[:200] if user_input else '(empty)'}\n\n"
                f"The user's request appears to be outside Sales Strategist capabilities. "
                f"Sales Strategist specialises in: sales scripts, pitch decks, and sales frameworks. "
                f"Sales Strategist CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                f"Generate a brief, helpful clarification message that:\n"
                f"1. Acknowledges what the user asked for\n"
                f"2. Politely explains that this is outside Sales Strategist's capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                f"3. Suggests what Sales Strategist can help with instead\n"
                f"4. Is professional, friendly, and concise (2-3 sentences max)"
            )
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            response = self.client.chat(messages, max_tokens=150)
            return response["content"].strip()
        except Exception as e:
            logger.warning(f"Failed to generate clarification: {e}")
            return (
                "I'm a Sales Strategist and can only help with specific sales tasks such as sales scripts, pitch decks, and sales frameworks."
            )

    def _set_missing_offer_details_clarification(self, state: SalesStrategistState) -> SalesStrategistState:
        """Set clarification message for missing offer_details."""
        state.clarification_needed = True
        state.missing_fields = ["offer_details"]
        
        # Generate LLM-based clarification message for a more "real" and friendly feel
        try:
            system_prompt = "You are a Sales Strategist, an internal business employee. Generate clear, friendly clarification messages."
            user_prompt = (
                f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                f"Missing field: offer_details\n\n"
                f"You are a Sales Strategist. To create a sales script/strategy, you need details about the product/service (offer). "
                f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                f"1. Acknowledges the user's request\n"
                f"2. Clearly explains what specific information is needed (offer details - what they're selling, what the product/service does)\n"
                f"3. Provides 1-2 concrete examples of how to provide this information\n"
                f"Keep it professional, friendly, and encouraging. Use Australian spelling."
            )
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            response = self.client.chat(messages, max_tokens=150)
            state.clarification_message = response["content"].strip()
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
            state.clarification_message = f"I need more details: {', '.join(field.replace('_', ' ').title() for field in state.missing_fields)}."
            
        state.status = Status.CLARIFYING
        return state

    def _store_extracted_fields(self, state: SalesStrategistState, extracted_data: dict[str, str]) -> None:
        """Sanitize and store extracted fields in state (Merge Strategy)."""
        # Only update if new value is present (prevent overwriting history with empty)
        if extracted_data.get("offer_details"):
            state.offer_details = self._sanitize_field(extracted_data.get("offer_details"), MAX_EXTRACTED_FIELD_LENGTH)
        
        if extracted_data.get("target_audience"):
            state.target_audience = self._sanitize_field(extracted_data.get("target_audience"), MAX_EXTRACTED_FIELD_LENGTH)
            
        if extracted_data.get("sales_channel"):
            state.sales_channel = self._sanitize_field(extracted_data.get("sales_channel"), MAX_EXTRACTED_FIELD_LENGTH)
            
        if extracted_data.get("pricing_structure"):
            state.pricing_structure = self._sanitize_field(extracted_data.get("pricing_structure"), MAX_EXTRACTED_FIELD_LENGTH)
            
        if extracted_data.get("objection_type"):
            state.objection_type = self._sanitize_field(extracted_data.get("objection_type"), MAX_EXTRACTED_FIELD_LENGTH)
            
        if extracted_data.get("sales_stage"):
            state.sales_stage = self._sanitize_field(extracted_data.get("sales_stage"), MAX_EXTRACTED_FIELD_LENGTH)
            
        if extracted_data.get("presentation_format"):
            state.presentation_format = self._sanitize_field(extracted_data.get("presentation_format"), MAX_EXTRACTED_FIELD_LENGTH)

    def _extract_input_details(self, state: SalesStrategistState) -> SalesStrategistState:
        """
        Extract structured fields from natural language input.

        Uses LLM for versatile extraction (with max_tokens limit).
        Validates that offer_details (mandatory) is present.
        """
        # Always run extraction to catch follow-up information
        req_id = request_id.get() or "N/A"
        try:
            # LLM extraction call with max_tokens limit for versatility
            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            messages = [{"role": "user", "content": user_prompt}]
            response = self.client.chat(messages, max_tokens=INPUT_EXTRACTION_MAX_TOKENS)
            extraction_result = response["content"].strip()

            # Parse extraction result
            extracted_data = self._parse_extraction_result(extraction_result)

            # --- PERSIST TASK TYPE ---
            # Save detected task type immediately so it survives clarification loops
            # Check for task keywords in input or extracted data
            input_lower = state.input.lower()
            detected_task = None
            for task_type in TaskType:
                if task_type.value in input_lower or task_type.value.replace("_", " ") in input_lower:
                    detected_task = task_type
                    break
            
            if detected_task:
                state.task_type = detected_task
                state.inferred_task_type = detected_task

            # Get offer_details and validate it's not a generic placeholder
            offer_details = extracted_data.get("offer_details") or ""
            offer_details_lower = offer_details.lower().strip()
            
            # SMART FALLBACK: Check Brain AI context for product_info if offer_details is missing
            if not offer_details or offer_details_lower in ("null", "none", "n/a", ""):
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    offer_details = f"{state.business_name} offer"
                    offer_details_lower = offer_details.lower().strip()
                elif state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    if product_details:
                        offer_details = f"{product_info} ({product_details})"
                    else:
                        offer_details = product_info
                    offer_details_lower = offer_details.lower().strip()
                    logger.info(f"Using product_info from Brain AI context for offer_details: {offer_details}")
            
            # Use offer from current input OR existing state
            has_existing_offer = bool(state.offer_details)
            is_valid_new_offer = offer_details and offer_details_lower not in ("null", "none", "n/a", "")

            # Check if offer_details is empty or null-like (and we don't have it in history)
            if not is_valid_new_offer and not has_existing_offer:
                return self._set_missing_offer_details_clarification(state)
            
            # Check if offer_details is just a task type or generic term (and we don't have it in history)
            if not has_existing_offer and (offer_details_lower in TASK_TYPE_KEYWORDS or (offer_details_lower in GENERIC_TOPICS and len(offer_details.split()) <= 2)):
                return self._set_missing_offer_details_clarification(state)
            
            # If we get here, offer_details seems valid - proceed with extraction
            # Update extracted_data with validated offer_details
            extracted_data["offer_details"] = offer_details

            # Sanitize and store extracted values
            self._store_extracted_fields(state, extracted_data)
            state.status = Status.PROCESSING
            return state

        except Exception as e:
            logger.error(f"[req_id={req_id}] Input extraction failed: {str(e)}", exc_info=True)
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["extraction"]
            return state

    def _determine_task_type(self, state: SalesStrategistState) -> SalesStrategistState:
        """
        Automatically determine task type(s) from user's input.
        Now supports multiple task types (e.g., "script and pitch deck").

        Uses LLM for versatile classification (with max_tokens limit).
        """
        req_id = request_id.get() or "N/A"
        try:
            # LLM classification with max_tokens limit for versatility
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            # Use max_tokens limit for classification (increase for multiple task detection)
            response = self.client.chat(messages, max_tokens=100)  # Increased for comma-separated responses
            inferred = response["content"].strip().lower()

            # Use enum values instead of magic strings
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
                    logger.info(f"[req_id={req_id}] Inferred task '{inferred}' invalid, but keeping existing task '{state.task_type}'")
                    # Clear clarification needed flag since we have a task and are processing details
                    state.clarification_needed = False
                    # Ensure we don't return None for task_type
                    # Since state is passed by ref/copy, we just don't touch task_type field
                    state.status = Status.PROCESSING
                    return state

                logger.info(f"[req_id={req_id}] Unclear task type inference: '{inferred}', defaulting to {DEFAULT_TASK_TYPE}")
                state.task_type = DEFAULT_TASK_TYPE
                state.inferred_task_type = DEFAULT_TASK_TYPE
                state.clarification_needed = False
                state.status = Status.PROCESSING
                return state

            # Store task type(s)
            if len(detected_tasks) == 1:
                # Single task type
                state.task_type = TaskType(detected_tasks[0])
                state.inferred_task_type = state.task_type
                state.multiple_task_types = None
                logger.info(f"[req_id={req_id}] Auto-detected single task type: {detected_tasks[0]}")
            else:
                # Multiple task types
                state.task_type = TaskType(detected_tasks[0])  # Primary task for backward compatibility
                state.inferred_task_type = state.task_type
                state.multiple_task_types = detected_tasks
                logger.info(f"[req_id={req_id}] Auto-detected multiple task types: {detected_tasks}")
            
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Task type inference failed: {str(e)}", exc_info=True)
            # Default to sales_script on error as expected by tests
            state.task_type = DEFAULT_TASK_TYPE
            state.inferred_task_type = DEFAULT_TASK_TYPE
            state.clarification_needed = False
            state.status = Status.PROCESSING
            return state

    def _process_sales_analysis(self, state: SalesStrategistState) -> SalesStrategistState:
        """
        Generate sales output using LLM based on task type(s).
        Supports single or multiple task types.

        Includes all extracted fields in the prompt.
        """
        req_id = request_id.get() or "N/A"
        try:
            # Check if multiple task types were detected
            if state.multiple_task_types and len(state.multiple_task_types) > 1:
                # Use multi-task prompt builder
                system_prompt = prompts.build_system_prompt()
                user_prompt = prompts.build_multi_task_sales_prompt(
                    task_types=state.multiple_task_types,
                    offer_details=state.offer_details or "",
                    target_audience=state.target_audience,
                    sales_channel=state.sales_channel,
                    pricing_structure=state.pricing_structure,
                    objection_type=state.objection_type,
                    sales_stage=state.sales_stage,
                    presentation_format=state.presentation_format,
                    original_input=state.input,
                )
                logger.info(f"[req_id={req_id}] Using multi-task prompt for: {state.multiple_task_types}")
            else:
                # Single task type (existing logic)
                task_type = state.task_type or state.inferred_task_type
                if not task_type:
                    task_type = DEFAULT_TASK_TYPE

                # Normalize task_type to string
                if isinstance(task_type, TaskType):
                    task_type_str = task_type.value
                else:
                    task_type_str = str(task_type)

                # Use base system prompt
                system_prompt = prompts.build_system_prompt()
                user_prompt = prompts.build_sales_analysis_prompt(
                    task_type=task_type_str,
                    offer_details=state.offer_details or "",
                    target_audience=state.target_audience,
                    sales_channel=state.sales_channel,
                    pricing_structure=state.pricing_structure,
                    objection_type=state.objection_type,
                    sales_stage=state.sales_stage,
                    presentation_format=state.presentation_format,
                    original_input=state.input,
                )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            # Main output - no max_tokens limit (let it use full context)
            response = self.client.chat(messages)
            state.output_content = response["content"].strip()
            
            # Token usage tracking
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
                
                # Enforce token limit if configured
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
            logger.error(f"[req_id={req_id}] Sales analysis processing failed: {str(e)}", exc_info=True)
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["processing"]
            return state

    def _format_output(self, state: SalesStrategistState) -> SalesStrategistState:
        """Finalize output and set completion status."""
        state.status = Status.COMPLETED
        # Add assistant response to history for future context
        if state.output_content:
            state.history.append({"role": "assistant", "content": state.output_content})
        return state

    def _request_clarification(self, state: SalesStrategistState) -> SalesStrategistState:
        """Request clarification from user for missing information."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            try:
                system_prompt = "You are a Sales Strategist, an internal business employee. Generate clear, friendly clarification messages."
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
                req_id = request_id.get() or "unknown"
                logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As Sales Strategist, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = f"I need more information: {', '.join([f.replace('_', ' ') for f in state.missing_fields])}."
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state

    def _handle_error(self, state: SalesStrategistState) -> SalesStrategistState:
        """Handle errors gracefully."""
        if not state.error_message:
            state.error_message = "An unexpected error occurred during sales strategy generation."
        state.status = Status.ERROR
        return state

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: SalesStrategistState) -> SalesStrategistResponse:
        """
        Convert state to a typed response dictionary.

        Returns:
            SalesStrategistResponse with all state fields
        """
        # Handle task_type - could be enum or string (Pydantic use_enum_values=True)
        task_type_value = None
        if state.task_type:
            if isinstance(state.task_type, TaskType):
                task_type_value = state.task_type.value
            else:
                task_type_value = str(state.task_type)
        
        # Handle status - ensure it's a string
        status_value = state.status.value if isinstance(state.status, Status) else str(state.status)
        
        return {
            "status": status_value,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
            "task_type": task_type_value,
            "request_id": request_id.get() or str(uuid.uuid4()),
        }

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(
        state: SalesStrategistState,
    ) -> Literal["clarify", "extract"]:
        """Route after validation."""
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(
        state: SalesStrategistState,
    ) -> Literal["clarify", "determine_task"]:
        """Route after extracting input details."""
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"

    @staticmethod
    def _route_after_process(
        state: SalesStrategistState,
    ) -> Literal["format", "error"]:
        """Route after processing based on status."""
        if state.status == Status.ERROR:
            return "error"
        return "format"

