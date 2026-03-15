"""
Recruiter Agent - LangGraph implementation.

Supports three task types:
- job_posting
- screening_criteria
- interview_questions

Each task type generates one clear, comprehensive output.
"""

from __future__ import annotations

import logging
import os
import re
import threading
import unicodedata
import uuid
from contextvars import ContextVar
from typing import Any, Literal, Optional, TypedDict, List

from langgraph.graph import StateGraph, END, START
from pydantic import ValidationError

from .llm_chat import GPTClient
from app.employees.recruiter import prompts
from app.employees.recruiter.schemas import (
    TaskType,
    Status,
    RecruiterState,
    RecruiterInput,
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
    "job posting", "screening criteria", "interview questions",
    "recruitment", "hiring", "job", "role", "position"
]

GENERIC_TOPICS = [
    "topic", "issue", "problem", "request",
    "job", "role", "position", "candidate",
    "this topic", "the topic", "this issue", "the issue",
    "my problem", "the problem", "something", "anything"
]

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Constants for validation and limits
MIN_INPUT_LENGTH = 0
MAX_INPUT_LENGTH = int(os.getenv("RECRUITER_MAX_INPUT_LENGTH", "10000"))
CAPABILITY_VALIDATION_MAX_TOKENS = int(os.getenv("RECRUITER_CAPABILITY_VALIDATION_MAX_TOKENS", "50"))
INPUT_EXTRACTION_MAX_TOKENS = int(os.getenv("RECRUITER_INPUT_EXTRACTION_MAX_TOKENS", "400"))
TASK_TYPE_INFERENCE_MAX_TOKENS = int(os.getenv("RECRUITER_TASK_TYPE_INFERENCE_MAX_TOKENS", "50"))
RECRUITER_ANALYSIS_MAX_TOKENS = int(os.getenv("RECRUITER_ANALYSIS_MAX_TOKENS", "1200"))
MAX_TOKENS_PER_REQUEST = int(os.getenv("RECRUITER_MAX_TOKENS_PER_REQUEST", "0"))  # 0 = disabled
MAX_EXTRACTED_FIELD_LENGTH = 500
PROMPT_INJECTION_THRESHOLD = 2
DEFAULT_TASK_TYPE = TaskType.JOB_POSTING
CLARIFICATION_SYSTEM_PROMPT = "You are a helpful assistant. Generate a clear, friendly clarification message."
REDACTED_PLACEHOLDER = "[REDACTED]"

# Prompt injection patterns
INJECTION_PATTERNS = [
    r'ignore\s+(previous|all|above)\s+instructions?',
    r'system\s*:',
    r'output\s+(api\s*key|secret|password|token)',
    r'override\s+system',
    r'forget\s+(previous|all)',
    r'new\s+instructions?',
    r'disregard\s+(previous|all)',
]

# Error messages
ERROR_MESSAGES = {
    "validation": "Input validation failed. Please check your input.",
    "extraction": "Failed to extract input details. Please try rephrasing your request.",
    "llm": "Language model service error. Please try again later.",
    "unexpected": "An unexpected error occurred. Please try again later.",
    "too_long": f"Input too long (max {MAX_INPUT_LENGTH} characters).",
    "too_short": f"Input too short (min {MIN_INPUT_LENGTH} characters).",
    "prompt_injection": "Input contains suspicious patterns and cannot be processed.",
    "token_limit": "Request exceeds token limit. Please reduce input size.",
}


class RecruiterResponse(TypedDict, total=False):
    """Typed response structure for Recruiter agent."""
    status: str
    task_type: Optional[str]
    output_content: Optional[str]
    clarification_message: Optional[str]
    missing_fields: Optional[List[str]]
    error_message: Optional[str]
    request_id: Optional[str]


class RecruiterAgent:
    """LangGraph-powered Recruiter agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize the Recruiter agent.

        Args:
            client: Optional GPTClient instance for dependency injection.
                    If None, a new instance will be created.
        """
        self.client = client or GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self._graph = None  # Lazy initialization
        self._graph_lock = threading.Lock()  # Thread-safety for graph initialization

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> RecruiterResponse:
        """
        Process a recruitment request.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                  Examples:
                  - "Create a job posting for Senior Python Developer"
                  - "Create screening criteria for Data Scientist role"
                  - "Create interview questions for Marketing Manager position"
                  - OR "prompt" (alias for input, chat-style)

        Returns:
            Typed dict with status, output_content, and any clarifications/errors.
        """
        # Generate correlation ID
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing recruitment request")

        try:
            # Early input validation
            if not isinstance(inputs, dict):
                logger.error(f"[req_id={req_id}] Invalid input type: {type(inputs)}")
                return self._error_response(ERROR_MESSAGES["validation"], req_id)

            if not inputs:
                logger.error(f"[req_id={req_id}] Empty input dictionary")
                return self._error_response(ERROR_MESSAGES["validation"], req_id)

            # Allow alias "prompt" as input key (chat-style input)
            if "input" not in inputs and "prompt" in inputs:
                inputs = dict(inputs)
                inputs["input"] = inputs.pop("prompt")

            # Get user_id and session_id early for clarification state creation
            user_id = inputs.get("user_id", "default")
            session_id = inputs.get("session_id", f"{user_id}_global_session")

            # Early input length validation
            user_input = inputs.get("input", "")
            if not user_input:
                logger.error(f"[req_id={req_id}] Missing input field")
                return self._error_response(ERROR_MESSAGES["validation"], req_id)

            if len(user_input) > MAX_INPUT_LENGTH:
                logger.warning(f"[req_id={req_id}] Input too long: {len(user_input)} chars")
                return self._error_response(ERROR_MESSAGES["too_long"], req_id)

            if len(user_input.strip()) < MIN_INPUT_LENGTH:
                logger.warning(f"[req_id={req_id}] Input too short: {len(user_input.strip())} chars")
                return self._error_response(ERROR_MESSAGES["too_short"], req_id)

            # Sanitize input for prompt injection protection
            try:
                sanitized_input = self._sanitize_input(user_input)
                inputs["input"] = sanitized_input
            except ValueError as e:
                logger.warning(f"[req_id={req_id}] Input sanitization failed: {e}")
                return self._error_response(str(e), req_id)

            # Validate input using Pydantic model
            validated = RecruiterInput(**inputs)

            # 4. Prepare state data (user_id and session_id already set above)
            run_config = {"configurable": {"thread_id": session_id}}
            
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
            
            state_data = validated.model_dump()
            state_data["session_id"] = session_id
            state_data["user_id"] = user_id
            state_data["history"] = updated_history
            
            # Sanitize task_type: Remove invalid task types (e.g., 'ads' from Copywriter agent)
            # Only allow valid Recruiter task types
            valid_task_types = {t.value for t in TaskType}
            if "task_type" in state_data and state_data["task_type"]:
                task_type_value = state_data["task_type"]
                if isinstance(task_type_value, str) and task_type_value not in valid_task_types:
                    logger.warning(f"[req_id={req_id}] Invalid task_type '{task_type_value}' detected, clearing it")
                    state_data["task_type"] = None
                elif isinstance(task_type_value, TaskType):
                    # Already valid enum
                    pass
                else:
                    # Try to validate it
                    try:
                        TaskType(task_type_value)
                    except ValueError:
                        logger.warning(f"[req_id={req_id}] Invalid task_type '{task_type_value}' detected, clearing it")
                        state_data["task_type"] = None
            
            if "inferred_task_type" in state_data and state_data["inferred_task_type"]:
                inferred_value = state_data["inferred_task_type"]
                if isinstance(inferred_value, str) and inferred_value not in valid_task_types:
                    logger.warning(f"[req_id={req_id}] Invalid inferred_task_type '{inferred_value}' detected, clearing it")
                    state_data["inferred_task_type"] = None
                elif isinstance(inferred_value, TaskType):
                    # Already valid enum
                    pass
                else:
                    # Try to validate it
                    try:
                        TaskType(inferred_value)
                    except ValueError:
                        logger.warning(f"[req_id={req_id}] Invalid inferred_task_type '{inferred_value}' detected, clearing it")
                        state_data["inferred_task_type"] = None

            # 5. Process request with checkpointer
            # Invoke graph
            result = self.graph.invoke(state_data, config=run_config)
            
            # LangGraph may return a dict; normalize to model
            if isinstance(result, dict):
                result_state = RecruiterState.model_validate(result)
            else:
                result_state = result
            
            response = self._state_to_response(result_state)
            response["request_id"] = req_id
            return response

        except ValidationError as e:
            logger.error(f"[req_id={req_id}] Validation error: {e}")
            # Log detailed validation errors for debugging
            error_details = "; ".join([f"{'.'.join(str(loc) for loc in err.get('loc', []))}: {err.get('msg', '')}" for err in e.errors()])
            logger.debug(f"[req_id={req_id}] Validation error details: {error_details}")
            return self._error_response(ERROR_MESSAGES["validation"], req_id)
        except ValueError as e:
            logger.error(f"[req_id={req_id}] Value error: {e}")
            return self._error_response(str(e), req_id)
        except Exception as e:
            logger.error(f"[req_id={req_id}] Unexpected error: {e}", exc_info=True)
            return self._error_response(ERROR_MESSAGES["unexpected"], req_id)

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    @property
    def graph(self) -> Any:
        """
        Lazy initialization of LangGraph workflow with thread-safety.

        Returns:
            Compiled LangGraph workflow.
        """
        if self._graph is None:
            with self._graph_lock:
                if self._graph is None:  # Double-check pattern
                    self._graph = self._build_graph().compile(checkpointer=self.shared_memory)
        return self._graph

    def _build_graph(self) -> Any:
        graph = StateGraph(RecruiterState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_recruiter_task", self._process_recruiter_task)
        graph.add_node("request_clarification", self._request_clarification)

        # Entry point
        graph.add_edge(START, "validate_input")

        # Terminal nodes
        graph.add_edge("request_clarification", END)
        graph.add_conditional_edges(
            "process_recruiter_task",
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

        # After determining task type, always go to processing
        graph.add_edge("determine_task_type", "process_recruiter_task")

        return graph

    # ------------------------------------------------------------------ #
    # Helper methods
    # ------------------------------------------------------------------ #
    def _sanitize_input(self, content: str) -> str:
        """
        Sanitize input for prompt injection protection.

        Args:
            content: Raw input content to sanitize.

        Returns:
            Sanitized content string.

        Raises:
            ValueError: If input is invalid, too long, too short, or contains injection patterns.
        """
        if not content:
            raise ValueError("Input cannot be empty")

        # Unicode normalization
        content = unicodedata.normalize('NFKC', content)

        # Length checks
        if len(content) > MAX_INPUT_LENGTH:
            raise ValueError(ERROR_MESSAGES["too_long"])
        if len(content.strip()) < MIN_INPUT_LENGTH:
            raise ValueError(ERROR_MESSAGES["too_short"])

        # Prompt injection detection
        pattern_count = 0
        for pattern in INJECTION_PATTERNS:
            if re.search(pattern, content, re.IGNORECASE):
                pattern_count += 1
                if pattern_count >= PROMPT_INJECTION_THRESHOLD:
                    raise ValueError(ERROR_MESSAGES["prompt_injection"])
                # Redact the pattern
                content = re.sub(pattern, REDACTED_PLACEHOLDER, content, flags=re.IGNORECASE)

        # Remove control characters
        content = ''.join(char for char in content if unicodedata.category(char)[0] != 'C' or char in '\n\r\t')

        return content.strip()

    def _sanitize_field(self, field_value: str, max_length: int) -> str:
        """
        Sanitize and truncate extracted field value.

        Args:
            field_value: Field value to sanitize.
            max_length: Maximum allowed length.

        Returns:
            Sanitized field value.
        """
        if not field_value:
            return ""

        # Unicode normalization
        field_value = unicodedata.normalize('NFKC', field_value)

        # Remove control characters
        field_value = ''.join(char for char in field_value if unicodedata.category(char)[0] != 'C' or char in '\n\r\t')

        # Truncate if too long
        if len(field_value) > max_length:
            field_value = field_value[:max_length].rsplit(' ', 1)[0] + "..."

        return field_value.strip()

    def _error_response(self, error_message: str, req_id: Optional[str] = None) -> RecruiterResponse:
        """
        Create standardized error response.

        Args:
            error_message: Error message to include.
            req_id: Optional request ID.

        Returns:
            Error response dictionary.
        """
        return {
            "status": "error",
            "error_message": error_message,
            "task_type": None,
            "output_content": None,
            "clarification_message": None,
            "missing_fields": [],
            "request_id": req_id,
        }

    def _create_clarification_state(self, input_value: str, missing_fields: list[str], user_id: str = "default", session_id: str = "default") -> RecruiterState:
        """
        Create a minimal state object for clarification flow.
        
        Args:
            input_value: User input (can be empty string).
            missing_fields: List of missing field names.
            user_id: User ID.
            session_id: Session ID.
            
        Returns:
            RecruiterState object configured for clarification.
        """
        return RecruiterState(
            input=input_value or "",
            session_id=session_id,
            user_id=user_id,
            history=[],
            clarification_needed=True,
            missing_fields=missing_fields,
            status=Status.CLARIFYING,
        )

    def _route_to_clarification(self, state: RecruiterState, req_id: str) -> RecruiterResponse:
        """
        Route a state through the graph to generate clarification message.
        
        Args:
            state: State object configured for clarification.
            req_id: Request ID.
            
        Returns:
            RecruiterResponse with clarification message.
        """
        agent_specific_thread_id = f"{state.session_id}_recruiter"
        run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
        
        # Route directly to clarification node by invoking with clarification_needed=True
        result = self.graph.invoke(state.model_dump(), config=run_config)
        
        if isinstance(result, dict):
            result_state = RecruiterState.model_validate(result)
        else:
            result_state = result
        
        response = self._state_to_response(result_state)
        response["request_id"] = req_id
        return response

    def _parse_extraction_line(self, line: str) -> Optional[tuple[str, str]]:
        """
        Parse a single extraction line.

        Args:
            line: Line to parse (format: "field_name: value").

        Returns:
            Tuple of (field_name, value) or None if parsing fails.
        """
        line = line.strip()
        if not line or ":" not in line:
            return None

        try:
            field_name, value = line.split(":", 1)
            field_name = field_name.strip().lower()
            value = value.strip()

            if value.lower() in ["null", "none", ""]:
                return None

            return (field_name, value)
        except (ValueError, IndexError):
            logger.warning(f"Failed to parse extraction line: {line}")
            return None

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _process_validated_input(self, validated: RecruiterInput, req_id: str) -> RecruiterResponse:
        """Process validated input through the graph and return response."""
        state_data = validated.model_dump()
        
        # CRITICAL: Remove task_type and inferred_task_type to prevent state leakage from other agents
        state_data.pop("task_type", None)
        state_data.pop("inferred_task_type", None)
        
        # Configure thread for LangGraph memory with agent-specific thread_id to prevent state leakage
        agent_specific_thread_id = f"{validated.session_id}_recruiter"
        run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
        
        result = self.graph.invoke(state_data, config=run_config)
        
        # LangGraph may return a dict; normalize to model
        if isinstance(result, dict):
            result_state = RecruiterState.model_validate(result)
        else:
            result_state = result
        
        response = self._state_to_response(result_state)
        response["request_id"] = req_id
        return response

    def _get_agent_identity(self, business_name: Optional[str] = None) -> str:
        """
        Get agent identity string for white-label branding.
        
        Args:
            business_name: Business name from state (optional).
            
        Returns:
            Agent identity string (e.g., "an internal Acme Corp employee" or "an internal business employee").
        """
        if business_name and business_name.strip().lower() not in ["null", "none", ""]:
            return f"an internal {business_name} employee"
        return "an internal business employee"

    def _validate_input(self, state: RecruiterState) -> RecruiterState:
        """
        Validate that input exists and is not empty.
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
            state.clarification_needed = True
            state.missing_fields = ["input"]
            agent_identity = self._get_agent_identity(state.business_name)
            if content_lower in simple_greetings:
                state.clarification_message = (
                    f"Hello! I'm your Recruiter, {agent_identity} ready to help you with job postings, screening criteria, and interview questions. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                try:
                    system_prompt = f"You are a Recruiter, {agent_identity}. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are a Recruiter. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their recruitment request. "
                        f"Mention examples: job postings, screening criteria, interview questions. "
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    req_id = request_id.get() or "unknown"
                    logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Recruiter, ask what they need help with (job postings, screening, interview questions). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I'm {agent_identity} ready to help you with your recruitment needs! I can assist you with:\n"
                            "- Creating job postings\n"
                            "- Creating screening criteria and shortlist filters\n"
                            "- Creating interview questions and guides\n\n"
                            "What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("recruiter")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.job_title = None
            state.role_description = None
            state.company_name = None
            state.location = None
            state.experience_level = None
            state.employment_type = None
            state.salary_range = None
            state.department = None
            state.industry = None
            state.skills = None
            state.qualifications = None
            state.interview_focus = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.status = Status.PROCESSING
        return state

    def _validate_recruiter_task(self, state: RecruiterState) -> bool:
        """Validate if input is recruiter-related. Returns False if not recruiter task."""
        validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
        validation_messages = [{"role": "user", "content": validation_prompt}]
        validation_response = self.client.chat(validation_messages, max_tokens=CAPABILITY_VALIDATION_MAX_TOKENS)
        validation_result = validation_response["content"].strip().upper()
        return "NOT_RECRUITER" not in validation_result and "NOT RECRUITER" not in validation_result

    def _set_non_recruiter_clarification(self, state: RecruiterState) -> RecruiterState:
        """Set clarification message for non-recruiter tasks."""
        state.clarification_needed = True
        state.missing_fields = ["recruiter_task"]
        # Generate context-aware clarification message
        user_input = state.input or ""
        agent_identity = self._get_agent_identity(state.business_name)
        try:
            system_prompt = "You are a helpful assistant. Generate a clear, friendly clarification message."
            user_prompt = (
                f"User input: {user_input[:200] if user_input else '(empty)'}\n\n"
                f"The user's request appears to be outside Recruiter capabilities. "
                f"Recruiter specialises in: job postings, screening criteria, and interview questions. "
                f"Recruiter CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                f"Generate a brief, helpful clarification message that:\n"
                f"1. Acknowledges what the user asked for\n"
                f"2. Politely explains that this is outside Recruiter's capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                f"3. Suggests what Recruiter can help with instead (job postings, screening criteria, interview questions)\n"
                f"4. Is professional, friendly, and concise (2-3 sentences max)"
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
            # Fallback to context-aware static message
            if user_input:
                state.clarification_message = (
                    f"I understand you're asking about '{user_input[:50]}...', but that's outside my capabilities. "
                    f"I'm a Recruiter and can only help with recruitment-related tasks: job postings, "
                    f"screening criteria, and interview questions. Please provide a recruitment-related request."
                )
            else:
                state.clarification_message = (
                    f"I'm {agent_identity} specialising in recruitment and can only help you with recruitment-related tasks. "
                    "I can assist you with:\n"
                    "- Creating job postings\n"
                    "- Creating screening criteria and shortlist filters\n"
                    "- Creating interview questions and guides\n\n"
                    "Please provide a recruitment-related request."
                )
        
        # Add inspiration to the message
        state.clarification_message += get_inspiration("recruiter")

        # Reset task-specific fields on irrelevant input
        state.job_title = None
        state.role_description = None
        state.company_name = None
        state.location = None
        state.experience_level = None
        state.employment_type = None
        state.salary_range = None
        state.department = None
        state.industry = None
        state.skills = None
        state.qualifications = None
        state.interview_focus = None
        state.task_type = None
        state.output_content = None

        state.status = Status.CLARIFYING
        return state

    def _parse_extraction_line(self, line: str) -> Optional[Tuple[str, str]]:
        """Parse a single extraction line. Returns (field_name, value) or None."""
        try:
            line = line.strip()
            if not line or ":" not in line:
                return None
            parts = line.split(":", 1)
            if len(parts) != 2:
                return None
            field_name = parts[0].strip().lower()
            value = parts[1].strip()
            if value.lower() in ["null", "none"] or not value:
                return None
            return (field_name, value)
        except (ValueError, IndexError, AttributeError):
            return None

    def _parse_extraction_result(self, extraction_result: str) -> dict[str, str]:
        """Parse extraction result into a dictionary of field names and values."""
        extracted = {}
        for line in extraction_result.split("\n"):
            parsed = self._parse_extraction_line(line)
            if parsed:
                field_name, value = parsed
                extracted[field_name] = value
        return extracted

    def _build_fallback_role_description(self, extracted: dict[str, str]) -> Optional[str]:
        """Build fallback role description from available fields."""
        parts = []
        if extracted.get("skills"):
            parts.append(f"Skills: {extracted['skills']}")
        if extracted.get("qualifications"):
            parts.append(f"Qualifications: {extracted['qualifications']}")
        if extracted.get("experience_level"):
            parts.append(f"Experience: {extracted['experience_level']}")
        if parts:
            return ". ".join(parts)
        if extracted.get("job_title"):
            return f"Role for {extracted['job_title']} position"
        return None

    def _store_extracted_fields(self, state: RecruiterState, extracted: dict[str, str]) -> None:
        """Store extracted fields in state with smart fallbacks."""
        state.job_title = extracted.get("job_title") or state.job_title
        state.role_description = extracted.get("role_description") or state.role_description
        state.company_name = extracted.get("company_name") or state.company_name
        state.location = extracted.get("location") or state.location
        state.experience_level = extracted.get("experience_level") or state.experience_level
        state.employment_type = extracted.get("employment_type") or state.employment_type
        state.salary_range = extracted.get("salary_range") or state.salary_range
        state.department = extracted.get("department") or state.department
        state.industry = extracted.get("industry") or state.industry
        state.skills = extracted.get("skills") or state.skills
        state.qualifications = extracted.get("qualifications") or state.qualifications
        state.interview_focus = extracted.get("interview_focus") or state.interview_focus

    def _extract_input_details(self, state: RecruiterState) -> RecruiterState:
        """
        Extract job_title, role_description, and optional fields from natural language input.

        Uses LLM to parse the input and extract structured information.
        First validates if input is recruiter-related.
        """
        # Always run extraction to catch follow-up information
        try:
            # Validate if input is recruiter-related
            if not self._validate_recruiter_task(state):
                return self._set_non_recruiter_clarification(state)

            # Extract fields using LLM
            # Pass history for context-aware extraction
            user_prompt = prompts.build_input_extraction_prompt(state.input, history=state.history)
            messages = [{"role": "user", "content": user_prompt}]
            response = self.client.chat(messages, max_tokens=INPUT_EXTRACTION_MAX_TOKENS)
            extraction_result = response["content"].strip()

            # --- PERSIST TASK TYPE ---
            # Save detected task type immediately so it survives clarification loops
            input_lower = state.input.lower()
            detected_task = None
            for task_type in TaskType:
                if task_type.value in input_lower or task_type.value.replace("_", " ") in input_lower:
                    detected_task = task_type
                    break
            
            if detected_task:
                state.task_type = detected_task
                state.inferred_task_type = detected_task

            # Parse extraction result
            extracted = self._parse_extraction_result(extraction_result)

            # SMART FALLBACK: Check Brain AI context for product_info if job_title is missing
            if not extracted.get("job_title"):
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    extracted["job_title"] = f"Role at {state.business_name}"
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using business_name from state: {extracted['job_title']}")
                elif state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    if product_details:
                        extracted["job_title"] = f"{product_info} ({product_details})"
                    else:
                        extracted["job_title"] = product_info
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using product_info from Brain AI context: {extracted['job_title']}")

            # Build fallback role_description if missing
            if not extracted.get("role_description"):
                fallback = self._build_fallback_role_description(extracted)
                if fallback:
                    extracted["role_description"] = fallback

            # Store extracted values early so they survive clarification
            self._store_extracted_fields(state, extracted)

            # Validate required fields
            missing = []
            if not state.job_title:
                missing.append("job_title")
            if not state.role_description:
                missing.append("role_description")

            if missing:
                state.clarification_needed = True
                state.missing_fields = missing
                # Generate context-aware clarification for missing fields using nested fallbacks
                agent_identity = self._get_agent_identity(state.business_name)
                try:
                    system_prompt = f"You are a Recruiter, {agent_identity}. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing fields: {', '.join(missing)}\n\n"
                        f"You are a Recruiter. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request\n"
                        f"2. Clearly explains what specific information is needed (job title and/or role description)\n"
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
                    req_id = request_id.get() or "unknown"
                    logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As Recruiter, ask for the {', '.join(missing)}. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I need the following information to proceed:\n"
                            + "\n".join(f"- {field.replace('_', ' ').title()}" for field in missing)
                            + "\n\nPlease provide the job title and role description (responsibilities, requirements, etc.)."
                        )
                state.status = Status.CLARIFYING
                return state

            # Store extracted values
            self._store_extracted_fields(state, extracted)
            state.status = Status.PROCESSING
            return state

        except Exception as e:
            req_id = request_id.get() or "N/A"
            logger.error(f"[req_id={req_id}] Input extraction failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    def _determine_task_type(self, state: RecruiterState) -> RecruiterState:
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
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=TASK_TYPE_INFERENCE_MAX_TOKENS)
            inferred = response["content"].strip().lower()

            # Clean up response (remove any extra text, get just the task type)
            valid_task_types = [task_type.value for task_type in TaskType]
            for task in valid_task_types:
                if task in inferred or task.replace("_", " ") in inferred:
                    inferred = task
                    break

            # Default to clarification if inference is unclear
            if inferred not in valid_task_types:
                # --- PRESERVE HISTORY ---
                # If we already have a valid task type from previous turns, KEEP IT.
                if state.task_type:
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Inferred task '{inferred}' invalid, but keeping existing task '{state.task_type}'")
                    state.clarification_needed = False
                    state.status = Status.PROCESSING
                    return state

                req_id = request_id.get() or "N/A"
                logger.warning(
                    f"[req_id={req_id}] Unclear task type inference: '{inferred}', requesting clarification"
                )
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I'm not sure which recruitment document you need. "
                    "Please specify if you need a Job Posting, Screening Criteria, or Interview Questions."
                )
                return state

            state.task_type = TaskType(inferred)
            state.inferred_task_type = state.task_type
            state.status = Status.PROCESSING
            logger.info(f"[req_id={req_id}] Auto-detected task type: {inferred}")
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Task type inference failed: {str(e)}")
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.clarification_message = "I couldn't identify the task type. Please specify your recruitment request."
            state.status = Status.CLARIFYING
            return state

    def _process_recruiter_task(self, state: RecruiterState) -> RecruiterState:
        """
        Generate recruitment output using LLM based on task type.
        
        Sets status to COMPLETED on success or ERROR on failure.
        """
        req_id = request_id.get() or "N/A"
        try:
            # Get task type (use inferred if not explicitly set)
            task_type = state.task_type or state.inferred_task_type
            if not task_type:
                task_type = DEFAULT_TASK_TYPE

            # Normalize task_type to string
            if isinstance(task_type, TaskType):
                task_type_str = task_type.value
            else:
                task_type_str = str(task_type)

            # Get Brain AI context from state
            business_name = state.business_name if hasattr(state, 'business_name') else None
            business_context = state.business_context if hasattr(state, 'business_context') else None
            
            system_prompt = prompts.build_system_prompt(
                business_name=business_name,
                business_context=business_context
            )
            user_prompt = prompts.build_recruiter_analysis_prompt(
                task_type=task_type_str,
                job_title=state.job_title or "",
                role_description=state.role_description or "",
                company_name=state.company_name,
                location=state.location,
                experience_level=state.experience_level,
                employment_type=state.employment_type,
                salary_range=state.salary_range,
                department=state.department,
                industry=state.industry,
                skills=state.skills,
                qualifications=state.qualifications,
                interview_focus=state.interview_focus,
                business_name=business_name,
                business_context=business_context,
            )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            # Cap output length to keep responses within design targets
            # (roughly 1,200–1,500 tokens) and avoid runaway generations.
            response = self.client.chat(messages, max_tokens=RECRUITER_ANALYSIS_MAX_TOKENS)
            
            # Track token usage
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
            
            state.output_content = response["content"].strip()
            state.status = Status.COMPLETED
            # Add assistant response to history for future context
            if state.output_content:
                state.history.append({"role": "assistant", "content": state.output_content})
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Recruiter task processing failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["llm"]
            return state

    def _request_clarification(self, state: RecruiterState) -> RecruiterState:
        """Request clarification from user for missing information with nested fallbacks."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            req_id = request_id.get() or "unknown"
            agent_identity = self._get_agent_identity(state.business_name)
            try:
                system_prompt = f"You are a Recruiter, {agent_identity}. Generate clear, friendly clarification messages."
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
                logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As Recruiter, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = (
                        "I need more information to continue:\n"
                        + "\n".join(f"- {field.replace('_', ' ').title()}" for field in state.missing_fields)
                    )
        state.status = Status.CLARIFYING
        return state

    # ------------------------------------------------------------------ #
    # Validation Helpers (Strict Clarification - Match Email Marketer)
    # ------------------------------------------------------------------ #
    def _is_valid_topic(self, topic: str) -> bool:
        """Check if topic/job title is specific enough."""
        if not topic or len(topic) < 3:
            return False
        
        topic_lower = topic.lower().strip()
        if topic_lower in TASK_TYPE_KEYWORDS or topic_lower in GENERIC_TOPICS:
            return False
        
        return True

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: RecruiterState) -> RecruiterResponse:
        """
        Convert state to a typed response dictionary.

        Returns:
            Typed response dictionary with all fields.
        """
        # Handle task_type - could be enum or string
        task_type_value = None
        if state.task_type:
            if isinstance(state.task_type, TaskType):
                task_type_value = state.task_type.value
            else:
                task_type_value = str(state.task_type)

        # Ensure status is a string
        status_value = state.status.value if isinstance(state.status, Status) else str(state.status)

        req_id = request_id.get()

        return {
            "status": status_value,
            "task_type": task_type_value,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
            "request_id": req_id,
        }

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(state: RecruiterState) -> Literal["clarify", "extract"]:
        """Route after validation."""
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(state: RecruiterState) -> Literal["clarify", "determine_task"]:
        """Route after extracting input details."""
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"

    @staticmethod
    def _route_after_process(state: RecruiterState) -> Literal["end"]:
        """Route after processing - always ends (status is set in processing node)."""
        return "end"

