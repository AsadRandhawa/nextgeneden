"""
Virtual Assistant Agent - LangGraph implementation.

Supports three task types:
- summary
- task_list
- draft
"""

from __future__ import annotations

import logging
import os
import re
import uuid
import unicodedata
from contextvars import ContextVar
from typing import Optional, Literal, List, TypedDict, Dict, Any
from pydantic import ValidationError

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.virtual_assistant import prompts
from app.employees.virtual_assistant.schemas import (
    TaskType,
    Status,
    VirtualAssistantState,
    VirtualAssistantInput,
    MAX_RECIPIENT_LENGTH,
    MAX_PURPOSE_LENGTH,
)
from app.memory.shared_memory import SharedMemoryService
from app.services.notion_service import NotionService
from app.core.agent_inspirations import get_inspiration

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

# Validation constants for strict clarification (match Email Marketer approach)
TASK_TYPE_KEYWORDS = [
    "summary", "task_list", "draft",
    "summarise", "summarize", "tasks", "email", "message",
    "notion", "todo", "pending"
]

GENERIC_TOPICS = [
    "topic", "issue", "problem", "request",
    "content", "text", "document", "information",
    "this topic", "the topic", "this issue", "the issue",
    "my problem", "the problem", "something", "anything"
]

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Constants
MAX_PREVIEW_LENGTH = 200
VALIDATION_MAX_TOKENS = 50
CAPABILITY_CHECK_MAX_TOKENS = 50
TASK_INFERENCE_MAX_TOKENS = 50
MAX_CONTENT_LENGTH = 50000
MIN_CONTENT_LENGTH = 10
REDACTED_PLACEHOLDER = "[REDACTED]"
MAX_EXTRACTION_LENGTH = 10000  # Maximum content length for regex extraction (DoS protection)

# Token limit configuration (0 = disabled, >0 = enabled)
# Set via environment variable: VA_MAX_TOKENS_PER_REQUEST
MAX_TOKENS_PER_REQUEST = int(os.getenv("VA_MAX_TOKENS_PER_REQUEST", "0"))

# Constants for prompts
CLARIFICATION_SYSTEM_PROMPT = "You are a helpful assistant. Generate a clear, friendly clarification message."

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

# Pre-compiled regex for control characters and special characters
_CONTROL_CHARS_PATTERN = re.compile(r'[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]')
_SPECIAL_CHARS_PATTERN = re.compile(r'[!@#$%^&*()_+=\[\]{}|;:,.<>?]{5,}')

# TypedDict for response structure
class VirtualAssistantResponse(TypedDict, total=False):
    """Typed response structure for Virtual Assistant agent."""
    status: str
    task_type: Optional[str]
    output_type: Optional[str]
    output_content: Optional[str]
    clarification_message: Optional[str]
    missing_fields: Optional[List[str]]
    error_message: Optional[str]
    error_type: Optional[str]  # Error type for debugging
    request_id: Optional[str]  # Correlation ID for tracing

# Standardized error messages
ERROR_MESSAGES = {
    "validation": "Please provide valid input. Content must be between 10 and 50,000 characters.",
    "task_type": "Invalid task type. Please choose one of: summary, task_list, draft.",
    "processing": "An error occurred while generating the output. Please try again.",
    "llm_failure": "Unable to process request. Please try again later.",
    "timeout": "Request timed out. Please try again with a shorter input.",
}


class VirtualAssistantAgent:
    """LangGraph-powered Virtual Assistant."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        """
        Initialize Virtual Assistant Agent.

        Args:
            client: Optional GPTClient instance (for dependency injection/testing).
                   If not provided, creates a new GPTClient instance.
        """
        self.client = client or GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self.notion_service = NotionService()
        self._graph = None  # Lazy initialization

    @property
    def graph(self):
        """Lazy initialization of LangGraph workflow."""
        if self._graph is None:
            self._graph = self._build_graph().compile(checkpointer=self.shared_memory)
        return self._graph

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> VirtualAssistantResponse:
        """
        Process a text-based request with comprehensive error handling.

        Args:
            inputs: Dictionary with 'content' (or 'prompt' alias) and optional
                   'task_type', 'recipient', 'purpose'.

        Returns:
            Plain dict with status, output, and any clarifications/errors.
            Always returns a dict, never raises exceptions.
        """
        # Generate correlation ID for request tracing
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing request")
        
        try:
            # Allow alias "prompt" as input key for content (chat-style input)
            if "content" not in inputs and "prompt" in inputs:
                inputs = dict(inputs)
                inputs["content"] = inputs.pop("prompt")

            # Sanitize input before validation
            if "content" in inputs and isinstance(inputs["content"], str):
                inputs["content"] = self._sanitize_input(inputs["content"])

            # Validate input using Pydantic model
            validated = VirtualAssistantInput(**inputs)

            # Configure thread for LangGraph memory
            # Use agent-specific thread_id to prevent state leakage from other agents
            agent_specific_thread_id = f"{validated.session_id}_virtual_assistant"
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
            updated_history = existing_history + [{"role": "user", "content": validated.content}]
            
            # Truncate history to prevent LangSmith payload size issues
            if len(updated_history) > MAX_HISTORY_MESSAGES:
                original_count = len(updated_history)
                updated_history = updated_history[-MAX_HISTORY_MESSAGES:]
                logger.info(f"[req_id={req_id}] History truncated: {original_count} → {MAX_HISTORY_MESSAGES} messages (prevents LangSmith payload size issues)")
            
            # Prepare state data with updated history
            state_data = validated.model_dump()
            state_data["history"] = updated_history
            
            result = self.graph.invoke(state_data, config=run_config)
            
            # LangGraph may return a dict; normalize to model
            if isinstance(result, dict):
                result_state = VirtualAssistantState.model_validate(result)
            else:
                result_state = result
            response = self._state_to_response(result_state)
            response["request_id"] = req_id
            logger.info(f"[req_id={req_id}] Request completed with status: {response['status']}")
            return response
        
        except ValidationError as e:
            logger.error(f"[req_id={req_id}] Validation error: {e}")
            return {
                "status": "error",
                "error_message": ERROR_MESSAGES["validation"],
                "error_type": "ValidationError",
                "request_id": req_id,
                "task_type": None,
                "output_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }
        except ValueError as e:
            # Catch ValueError from _sanitize_input (e.g., too long, too short)
            logger.error(f"[req_id={req_id}] Input validation error: {e}")
            # Include the specific error message if it's about length/validation
            error_msg = str(e) if "too long" in str(e).lower() or "too short" in str(e).lower() else ERROR_MESSAGES["validation"]
            return {
                "status": "error",
                "error_message": error_msg,
                "error_type": "ValueError",
                "request_id": req_id,
                "task_type": None,
                "output_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }
        except Exception as e:
            logger.error(f"[req_id={req_id}] Processing error: {e}", exc_info=True)
            return {
                "status": "error",
                "error_message": ERROR_MESSAGES["processing"],
                "error_type": type(e).__name__,
                "request_id": req_id,
                "task_type": None,
                "output_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(VirtualAssistantState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("request_clarification", self._request_clarification)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_task", self._process_task)
        graph.add_node("format_output", self._format_output)
        graph.add_node("handle_error", self._handle_error)

        # Entry point
        graph.add_edge(START, "validate_input")

        graph.add_edge("format_output", END)
        graph.add_edge("request_clarification", END)
        graph.add_edge("handle_error", END)

        graph.add_conditional_edges(
            "validate_input",
            self._route_after_validation,
            {
                "clarify": "request_clarification",
                "infer": "determine_task_type",
                "process": "process_task",
            },
        )
        graph.add_edge("determine_task_type", "process_task")
        graph.add_conditional_edges(
            "process_task",
            self._route_after_process,
            {
                "format": "format_output",
                "error": "handle_error",
            },
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _sanitize_input(self, content: str) -> str:
        """
        Sanitize user input to prevent prompt injection attacks.

        Args:
            content: Raw user input string

        Returns:
            Sanitized content string

        Raises:
            ValueError: If input is too long or contains dangerous patterns
        """
        if not content:
            return content

        # Normalize Unicode (NFKC) to handle encoding issues
        content = unicodedata.normalize('NFKC', content)

        # Check length (DoS protection)
        if len(content) > MAX_CONTENT_LENGTH:
            raise ValueError(
                f"Input too long (max {MAX_CONTENT_LENGTH} characters). "
                f"Received {len(content)} characters."
            )

        # Remove common prompt injection patterns using pre-compiled regex
        sanitized = content
        patterns_found = []
        
        for pattern, replacement in _INJECTION_PATTERNS:
            if pattern.search(sanitized):
                patterns_found.append(pattern.pattern)
                sanitized = pattern.sub(replacement, sanitized)

        if patterns_found:
            logger.warning(
                f"Prompt injection pattern(s) detected and sanitized: "
                f"{len(patterns_found)} pattern(s) found"
            )

        # Remove control characters (except newline, tab) using pre-compiled pattern
        sanitized = _CONTROL_CHARS_PATTERN.sub('', sanitized)

        # Limit consecutive special characters using pre-compiled pattern
        sanitized = _SPECIAL_CHARS_PATTERN.sub(REDACTED_PLACEHOLDER, sanitized)

        return sanitized.strip()

    def _sanitize_field(self, field_value: str, max_length: int) -> str:
        """
        Sanitize a field value (recipient, purpose) before adding to prompts.
        
        Args:
            field_value: Field value to sanitize
            max_length: Maximum allowed length
            
        Returns:
            Sanitized field value
        """
        if not field_value:
            return field_value
        
        # Normalize Unicode
        sanitized = unicodedata.normalize('NFKC', field_value)
        
        # Check length
        if len(sanitized) > max_length:
            sanitized = sanitized[:max_length]
            req_id = request_id.get() or "unknown"
            logger.warning(f"[req_id={req_id}] Field value truncated to {max_length} characters")
        
        # Remove control characters
        sanitized = _CONTROL_CHARS_PATTERN.sub('', sanitized)
        
        # Remove prompt injection patterns (basic check)
        for pattern, replacement in _INJECTION_PATTERNS[:5]:  # Use first 5 most critical patterns
            if pattern.search(sanitized):
                sanitized = pattern.sub(replacement, sanitized)
                req_id = request_id.get() or "unknown"
                logger.warning(f"[req_id={req_id}] Prompt injection pattern detected in field value")
        
        return sanitized.strip()

    def _generate_clarification_message(
        self, content: str, task_type: Optional[str], missing_fields: List[str]
    ) -> str:
        """
        Generate a context-aware clarification message based on task type and provided content.
        """
        # Handle simple greetings or empty content
        content_lower = (content or "").lower().strip()
        simple_greetings = ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "greetings"]
        
        if not content or content_lower in simple_greetings:
            if content_lower in simple_greetings:
                return (
                    f"Hello! I'm your Virtual Assistant, ready to help with summaries, task lists, and email/message drafts. "
                    f"What would you like me to help you with today?"
                )
            else:
                return (
                    "I'm ready to help! I can assist with:\n"
                    "- Creating summaries from text or documents\n"
                    "- Organising tasks into prioritised lists\n"
                    "- Drafting emails and messages\n\n"
                    "What would you like me to help you with?"
                )
        
        try:
            system_prompt = CLARIFICATION_SYSTEM_PROMPT
            user_prompt = (
                f"Task type: {task_type or 'not specified'}\n"
                f"User input: {content[:MAX_PREVIEW_LENGTH] if content else '(empty)'}\n"
                f"Missing: {', '.join(missing_fields)}\n\n"
                "Generate a brief, helpful clarification message asking for the missing information. "
                "Be specific about what's needed based on the task type. "
                "If content was provided but seems incomplete, acknowledge what was provided. "
                "Keep it professional, friendly, and concise (2-3 sentences max)."
            )
            
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            
            response = self.client.chat(messages)
            return response["content"].strip()
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.warning(f"[req_id={req_id}] Failed to generate clarification message: {e}")
            # Fallback to context-aware task-specific messages
            if task_type == "summary":
                if content:
                    return f"Thank you for your request. To create a summary, I need the actual text or document content you'd like me to summarise. You mentioned: '{content[:50]}...' - could you please provide the full content?"
                return "I'd be happy to create a summary for you. Please provide the text, document, or content you'd like me to summarise."
            elif task_type == "task_list":
                if content:
                    return f"Thank you for your request. To create a task list, I need the tasks, activities, or items you'd like me to organise. You mentioned: '{content[:50]}...' - could you please provide the full list of tasks?"
                return "I can help you create a task list. Please provide the tasks, activities, or items you'd like me to organise into a prioritised list."
            elif task_type == "draft":
                if content:
                    return f"Thank you for your request. To draft an email or message, I need more details. You mentioned: '{content[:50]}...' - could you please provide the recipient, purpose, and any key points you'd like included?"
                return "I can help you draft an email or message. Please provide the content, recipient details, and purpose of the communication."
            else:
                if content:
                    return f"Thank you for your message. To help you, I need more information. You mentioned: '{content[:50]}...' - could you please provide more details about what you'd like me to do?"
                return "I need the actual content you'd like me to process. Please provide the text, document content, or specific details you want me to work with."

    def _check_content_validity(self, content: str, task_type: Optional[str], state: VirtualAssistantState) -> bool:
        """
        Check if content contains actual processable data or just a request.
        Returns True if content is valid, False if missing.
        """
        # Handle empty or whitespace-only input - return False to trigger clarification
        if not content or not content.strip():
            return False

        # Skip content validation for Notion tasks as the content comes from Notion
        # Check both explicit task type and keyword heuristic
        if task_type == TaskType.NOTION_TASKS or "notion" in content.lower() or "task" in content.lower() or "todo" in content.lower():
            return True
        
        # Use LLM to analyze if input contains actual content or just a request
        try:
            # TINY validation call - no system prompt needed
            validation_prompt = prompts.build_validation_prompt(content, state.history)
            messages = [
                {"role": "user", "content": validation_prompt},
            ]
            
            response = self.client.chat(messages, max_tokens=VALIDATION_MAX_TOKENS)
            validation_result = response["content"].strip().upper()
            
            # Check if LLM determined content is missing
            return "MISSING_CONTENT" not in validation_result and "MISSING" not in validation_result
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.warning(f"[req_id={req_id}] Validation analysis failed, using basic check: {e}")
            # Fallback: basic check for very short requests
            if len(content.split()) <= 5:
                content_lower = content.lower()
                request_keywords = ["summary", "summarise", "summarize", "task", "draft", "create", "make", "give me"]
                if any(keyword in content_lower for keyword in request_keywords):
                    return False
            return True

    def _normalize_task_type(self, task_type: Optional[TaskType | str]) -> Optional[TaskType]:
        """
        Normalize task type to TaskType enum.
        
        Args:
            task_type: Task type as TaskType enum, string, or None
            
        Returns:
            TaskType enum or None if invalid/None
        """
        if task_type is None:
            return None
        if isinstance(task_type, TaskType):
            return task_type
        try:
            return TaskType(task_type.lower().strip())
        except ValueError:
            return None

    def _is_va_task(self, content: str, state: VirtualAssistantState) -> bool:
        """
        Check if input is within Virtual Assistant capabilities using LLM.
        
        Args:
            content: User input content
            
        Returns:
            True if it's a VA task, False otherwise
        """
        # Check for simple greetings or small talk - these should be treated as needing content, not capability clarification
        content_lower = content.lower().strip()
        simple_greetings = ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "greetings", "thanks", "thank you"]
        if content_lower in simple_greetings or len(content.split()) <= 2:
            # Simple greetings or very short messages should be treated as needing content, not capability check
            return True  # Allow it to proceed to content validation
        
        try:
            capability_prompt = prompts.build_capability_validation_prompt(content, state.history)
            capability_messages = [{"role": "user", "content": capability_prompt}]
            capability_response = self.client.chat(capability_messages, max_tokens=CAPABILITY_CHECK_MAX_TOKENS)
            capability_result = capability_response["content"].strip().upper()
            
            # Check for explicit VA_TASK, but not NOT_VA_TASK
            return "VA_TASK" in capability_result and "NOT" not in capability_result
        except Exception as e:
            logger.warning("Capability validation failed, assuming VA task: %s", str(e))
            return True  # Default to allowing if check fails

    def _set_capability_clarification(self, state: VirtualAssistantState) -> VirtualAssistantState:
        """Set clarification message for out-of-scope tasks."""
        content = state.content or ""
        
        # Generate context-aware clarification message
        try:
            system_prompt = CLARIFICATION_SYSTEM_PROMPT
            user_prompt = (
                f"User input: {content[:MAX_PREVIEW_LENGTH] if content else '(empty)'}\n\n"
                f"The user's request appears to be outside Virtual Assistant capabilities. "
                f"Virtual Assistant specialises in: summaries, task lists, and email/message drafts. "
                f"Virtual Assistant CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, SEO, keyword research, social media, data analysis, "
                f"business strategy, technical questions, sales scripts, pitch decks, legal advice, medical advice, or actually building/implementing things.\n\n"
                f"Generate a brief, helpful clarification message that:\n"
                f"1. Acknowledges what the user asked for\n"
                f"2. Politely explains that this is outside Virtual Assistant's capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                f"3. Suggests what Virtual Assistant can help with instead\n"
                f"4. Is professional, friendly, and concise (2-3 sentences max)"
            )
            
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            
            response = self.client.chat(messages)
            clarification_msg = response["content"].strip()
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.warning(f"[req_id={req_id}] Failed to generate capability clarification: {e}")
            # Fallback to context-aware static message
            if content:
                clarification_msg = (
                    f"I understand you're asking about '{content[:50]}...', but that's outside my capabilities. "
                    f"I'm a Virtual Assistant specialising in summaries, task lists, and email/message drafts. "
                    f"Please provide a task I can assist with: summarising content, creating task lists, or drafting emails/messages."
                )
            else:
                clarification_msg = (
                    "I'm a Virtual Assistant specialising in summaries, task lists, and email/message drafts. "
                    "I can't help with SEO, keyword research, social media, data analysis, business strategy, coding, or technical questions. "
                    "Please provide a task I can assist with: summarising content, creating task lists, or drafting emails/messages."
                )
        
        
        # Add inspiration to the message
        clarification_msg += get_inspiration("virtual_assistant")

        # Reset task-specific fields on irrelevant input
        state.task_type = None
        state.recipient = None
        state.purpose = None
        state.output_content = None

        state.clarification_needed = True
        state.missing_fields = []
        state.clarification_message = clarification_msg
        state.status = Status.CLARIFYING
        return state

    def _get_task_type_str(self, state: VirtualAssistantState) -> Optional[str]:
        """Extract task type as string from state."""
        if state.task_type:
            if isinstance(state.task_type, str):
                return state.task_type
            return state.task_type.value
        return None

    def _set_content_clarification(self, state: VirtualAssistantState, content: str) -> VirtualAssistantState:
        """Set clarification message for missing content."""
        task_type_str = self._get_task_type_str(state)
        clarification_msg = self._generate_clarification_message(
            content, task_type_str, ["content"]
        )
        state.clarification_needed = True
        state.missing_fields = ["content"]
        state.clarification_message = clarification_msg
        state.status = Status.CLARIFYING
        return state

    def _validate_input(self, state: VirtualAssistantState) -> VirtualAssistantState:
        """Validate input and set clarification flags if needed."""
        # Reset transient state fields for a new turn
        state.clarification_needed = False
        state.clarification_message = None
        state.missing_fields = []
        
        # Handle empty content - normalize to empty string
        content = state.content.strip() if state.content else ""
        content_lower = content.lower().strip()
        simple_greetings = ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "greetings", "thanks", "thank you"]
        
        # If it's a short message but we have history, it might be a follow-up answer
        is_follow_up = len(state.history) > 1 and len(content.split()) <= 3
        
        if not content or content_lower in simple_greetings or (len(content.split()) <= 2 and not is_follow_up):
            # Simple greetings or very short messages should get friendly response
            state.clarification_needed = True
            state.missing_fields = ["content"]
            if content_lower in simple_greetings:
                state.clarification_message = (
                    f"Hello! I'm your Virtual Assistant, ready to help with summaries, task lists, and email/message drafts. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                try:
                    system_prompt = "You are a Virtual Assistant, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{content[:100] if content else '(empty or very short message)'}'\n\n"
                        f"You are a Virtual Assistant. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their request. "
                        f"Mention examples: summaries, task lists, email/message drafts. "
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
                            {"role": "user", "content": f"User said: '{content[:50] if content else 'nothing'}'. As Virtual Assistant, ask what they need help with (summaries, task lists, drafts). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            "I'm ready to help! I can assist with:\n"
                            "- Creating summaries from text or documents\n"
                            "- Organising tasks into prioritised lists\n"
                            "- Drafting emails and messages\n\n"
                            "What would you like me to help you with?"
                        )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("virtual_assistant")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.task_type = None
            state.recipient = None
            state.purpose = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state
        
        # Step 2: Check if input is within Virtual Assistant capabilities
        if not self._is_va_task(content, state):
            return self._set_capability_clarification(state)
        
        # Step 3: Check if content is valid
        task_type_str = self._get_task_type_str(state)
        if not self._check_content_validity(content, task_type_str, state):
            return self._set_content_clarification(state, content)

        # Step 4: Normalize task_type if provided as a string
        normalized_task_type = self._normalize_task_type(state.task_type)
        if state.task_type is not None and normalized_task_type is None:
            # Invalid task type provided
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.clarification_message = ERROR_MESSAGES["task_type"]
            state.status = Status.CLARIFYING
            return state
        state.task_type = normalized_task_type

        state.validated = True
        state.status = Status.PROCESSING
        return state

    def _request_clarification(self, state: VirtualAssistantState) -> VirtualAssistantState:
        # Clarification already set in validation step; ensure status is clarifying.
        state.status = Status.CLARIFYING
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            req_id = request_id.get() or "unknown"
            try:
                system_prompt = "You are a Virtual Assistant, an internal business employee. Generate clear, friendly clarification messages."
                user_prompt = (
                    f"User input: '{state.content[:200] if state.content else '(empty)'}'\n"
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
                    messages = [{"role": "user", "content": f"As Virtual Assistant, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = (
                        "I need more information to continue:\n"
                        + "\n".join(f"- {field.replace('_', ' ').title()}" for field in state.missing_fields)
                    )
        return state

    # ------------------------------------------------------------------ #
    # Validation Helpers (Strict Clarification - Match Email Marketer)
    # ------------------------------------------------------------------ #
    def _is_valid_topic(self, topic: str) -> bool:
        """Check if topic/content is specific enough."""
        if not topic or len(topic) < 3:
            return False
        
        topic_lower = topic.lower().strip()
        if topic_lower in TASK_TYPE_KEYWORDS or topic_lower in GENERIC_TOPICS:
            return False
        
        return True

    def _determine_task_type(self, state: VirtualAssistantState) -> VirtualAssistantState:
        """
        Automatically determine task type(s) from user's content/prompt.
        IMPROVED: Now supports multiple task types (e.g., "summary and task list").
        Uses LLM to analyze the request and infer the appropriate task type(s).
        """
        # Early return if task type is already set (e.g., from a previous turn)
        if state.task_type:
            logger.info(f"Task type already set to {state.task_type}, skipping inference")
            return state

        # TINY classification prompt - no system prompt needed
        user_prompt = prompts.build_task_type_inference_prompt(state.content, state.history)
        messages = [
            {"role": "user", "content": user_prompt},
        ]
        try:
            response = self.client.chat(messages, max_tokens=100)  # Increased for comma-separated responses
            inferred = response["content"].strip().lower()
            
            valid_task_values = [task.value for task in TaskType]
            
            # Parse multiple task types (comma-separated)
            detected_tasks = []
            
            # Check for comma-separated list
            if "," in inferred:
                parts = [p.strip() for p in inferred.split(",")]
                for part in parts:
                    for task_value in valid_task_values:
                        if task_value in part or part in task_value:
                            if task_value not in detected_tasks:
                                detected_tasks.append(task_value)
                            break
            else:
                # Single task type - check if any valid task type is mentioned
                for task_value in valid_task_values:
                    if task_value in inferred or inferred in task_value:
                        detected_tasks.append(task_value)
                        break
            
            # Request clarification if inference is unclear (instead of defaulting)
            if not detected_tasks:
                req_id = request_id.get() or "unknown"
                logger.warning(f"[req_id={req_id}] Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the task type from your input. "
                    "Please specify one of: summary, task_list, or draft."
                )
                state.status = Status.CLARIFYING
                return state
            
            # Store task type(s)
            if len(detected_tasks) == 1:
                # Single task type
                state.task_type = TaskType(detected_tasks[0])
                state.inferred_task_type = state.task_type
                state.multiple_task_types = None
                logger.info(f"Auto-detected single task type: {detected_tasks[0]}")
            else:
                # Multiple task types
                state.task_type = TaskType(detected_tasks[0])  # Primary task for backward compatibility
                state.inferred_task_type = state.task_type
                state.multiple_task_types = detected_tasks
                logger.info(f"Auto-detected multiple task types: {detected_tasks}")
            
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.error(f"[req_id={req_id}] Task type inference failed: {e}")
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["task_type"]
            return state

    def _process_task(self, state: VirtualAssistantState) -> VirtualAssistantState:
        """Process the task based on task type."""
        # Get and validate task type
        task_type = self._get_and_validate_task_type(state)
        if state.status == Status.ERROR:
            return state
        
        # Draft-specific validation: ensure key context is provided before drafting
        if task_type == TaskType.DRAFT and self._draft_context_missing(state):
            return state
        
        # Execute task processing
        return self._execute_task_processing(state, task_type)

    def _get_and_validate_task_type(self, state: VirtualAssistantState) -> Optional[TaskType]:
        """
        Get and validate task type from state.
        
        Returns:
            Validated TaskType or None if invalid
        """
        task_type = state.task_type or state.inferred_task_type
        if not task_type:
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["task_type"]
            return None

        # Normalize task_type using helper method
        normalized_task_type = self._normalize_task_type(task_type)
        if normalized_task_type is None:
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["task_type"]
            return None

        # Validate task type is one of the supported types
        # Validate task type is one of the supported types
        if normalized_task_type not in {TaskType.SUMMARY, TaskType.TASK_LIST, TaskType.DRAFT, TaskType.NOTION_TASKS}:
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["task_type"]
            return None
        
        return normalized_task_type

    def _execute_task_processing(self, state: VirtualAssistantState, task_type: TaskType) -> VirtualAssistantState:
        """
        Execute the actual task processing with LLM.
        IMPROVED: Supports single or multiple task types.
        
        Args:
            state: Current state
            task_type: Validated task type
            
        Returns:
            Updated state with output
        """
        system_prompt = prompts.build_system_prompt(
            business_name=state.business_name,
            business_context=state.business_context
        )
        
        # Check if multiple task types were detected
        if state.multiple_task_types and len(state.multiple_task_types) > 1:
            # Use multi-task prompt builder
            processing_prompt = prompts.build_multi_task_virtual_assistant_prompt(
                task_types=state.multiple_task_types,
                business_name=state.business_name,
                business_context=state.business_context
            )
            formatting_prompt = ""  # Multi-task prompt includes formatting
        else:
            # Single task type (existing logic)
            processing_prompt = prompts.build_processing_prompt(
                task_type=task_type.value,
                business_name=state.business_name,
                business_context=state.business_context
            )
            formatting_prompt = prompts.build_output_formatting_prompt(task_type.value)

        # Inject Notion data if task type is NOTION_TASKS
        content_to_process = state.content
        if task_type == TaskType.NOTION_TASKS:
            tasks_data = self.notion_service.get_tasks()
            content_to_process = f"User Query: {state.content}\n\nNotion Data:\n{tasks_data}"

        # Build user prompt efficiently using list join
        prompt_parts = [processing_prompt]
        if formatting_prompt:
            prompt_parts.append(formatting_prompt)
        prompt_parts.append(content_to_process)
        
        # Sanitize recipient and purpose before adding to prompt
        if state.recipient:
            sanitized_recipient = self._sanitize_field(state.recipient, MAX_RECIPIENT_LENGTH)
            prompt_parts.append(f"Recipient: {sanitized_recipient}")
        if state.purpose:
            sanitized_purpose = self._sanitize_field(state.purpose, MAX_PURPOSE_LENGTH)
            prompt_parts.append(f"Purpose: {sanitized_purpose}")
        
        user_prompt = "\n\n".join(prompt_parts)

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]

        req_id = request_id.get() or "unknown"
        try:
            logger.info(f"[req_id={req_id}] Processing {task_type.value} task")
            response = self.client.chat(messages)
            
            # Track token usage
            if "usage" in response:
                usage = response["usage"]
                total_tokens = usage.get("total_tokens", 0)
                prompt_tokens = usage.get("prompt_tokens", 0)
                completion_tokens = usage.get("completion_tokens", 0)
                
                # Log usage (always enabled)
                logger.info(
                    f"[req_id={req_id}] Token usage - "
                    f"Total: {total_tokens:,}, "
                    f"Prompt: {prompt_tokens:,}, "
                    f"Completion: {completion_tokens:,}"
                )
                
                # Check limit if enabled (optional - disabled by default)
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
            state.output_type = task_type.value
            # Status will be set to COMPLETED in _format_output node
            logger.info(f"[req_id={req_id}] Task processing completed successfully")
            return state
        except Exception as e:
            logger.error(f"[req_id={req_id}] Processing failed: {e}", exc_info=True)
            state.status = Status.ERROR
            state.error_message = ERROR_MESSAGES["processing"]
            return state

    def _format_output(self, state: VirtualAssistantState) -> VirtualAssistantState:
        # Output already formatted by the LLM prompt; finalize status.
        state.status = Status.COMPLETED
        # Add assistant response to history for future context
        if state.output_content:
            state.history.append({"role": "assistant", "content": state.output_content})
        return state

    def _handle_error(self, state: VirtualAssistantState) -> VirtualAssistantState:
        """Handle errors gracefully with standardized messages."""
        if not state.error_message:
            state.error_message = ERROR_MESSAGES["processing"]
        state.status = Status.ERROR
        return state

    # ------------------------------------------------------------------ #
    # Draft helpers
    # ------------------------------------------------------------------ #
    def _generate_draft_clarification(
        self, content: str, recipient: Optional[str], purpose: Optional[str], missing: List[str]
    ) -> str:
        """
        Generate context-aware clarification message for draft requests.
        """
        try:
            system_prompt = CLARIFICATION_SYSTEM_PROMPT  # Reuse same prompt for draft clarification
            user_prompt = (
                f"User wants to draft an email/message.\n"
                f"Content provided: {content[:MAX_PREVIEW_LENGTH] if content else 'None'}\n"
                f"Recipient: {recipient or 'Not provided'}\n"
                f"Purpose: {purpose or 'Not provided'}\n"
                f"Missing: {', '.join(missing)}\n\n"
                "Generate a brief, helpful clarification message asking for the missing information. "
                "Acknowledge what was already provided. Be specific about what's needed. "
                "Keep it professional, friendly, and concise (2-3 sentences max)."
            )
            
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            
            response = self.client.chat(messages)
            return response["content"].strip()
        except Exception as e:
            req_id = request_id.get() or "unknown"
            logger.warning(f"[req_id={req_id}] Failed to generate draft clarification: {e}")
            # Fallback
            missing_str = " and ".join(missing)
            return f"To draft your email, I need the {missing_str}. Please provide this information so I can proceed."

    def _draft_context_missing(self, state: VirtualAssistantState) -> bool:
        """Check draft-specific context and set clarification if missing."""
        # Extract recipient and purpose from content if not provided separately
        content = state.content or ""
        recipient = state.recipient
        purpose = state.purpose
        
        # Limit content length for regex matching to prevent DoS
        content_for_extraction = content[:MAX_EXTRACTION_LENGTH] if len(content) > MAX_EXTRACTION_LENGTH else content
        
        # Try to extract from content if not provided - improved natural language patterns
        if not recipient:
            # Look for patterns like "to [name]", "for [name]", "send to [name]", etc.
            recipient_patterns = [
                r'(?:to|for|send to|email to|message to)\s+(?:my\s+)?(?:friend|colleague|boss|manager|client|customer|team|family|relative|brother|sister|mother|father|dad|mom|wife|husband|partner)\s+([a-zA-Z]+)',
                r'(?:to|for|send to|email to|message to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)',  # Capitalized names
                r'(?:Recipient|To|Send to|Email to)[:\s]+([^\n,\.]+)',
            ]
            for pattern in recipient_patterns:
                recipient_match = re.search(pattern, content_for_extraction, re.IGNORECASE)
                if recipient_match:
                    recipient = recipient_match.group(1).strip()
                    # Clean up common prefixes
                    recipient = re.sub(r'^(my\s+|dear\s+)', '', recipient, flags=re.IGNORECASE).strip()
                    # Sanitize extracted recipient
                    recipient = self._sanitize_field(recipient, MAX_RECIPIENT_LENGTH)
                    if recipient:
                        state.recipient = recipient
                        break
        
        if not purpose:
            # Look for patterns like "for [purpose]", "about [purpose]", "regarding [purpose]", etc.
            purpose_patterns = [
                r'(?:for|about|regarding|concerning)\s+(?:inviting|writing|drafting|sending|creating|making)\s+(.+?)(?:\s+on\s+|\s+to\s+|$|\.)',
                r'(?:for|about|regarding)\s+([^\.\n]+?)(?:\s+on\s+\d+|$|\.)',
                r'(?:Purpose|Subject|About|Regarding)[:\s]+([^\n]+)',
                r'(?:invitation|meeting|event|announcement|request|proposal|update|reminder)\s+(?:for|on|about)\s+([^\.\n]+)',
            ]
            for pattern in purpose_patterns:
                purpose_match = re.search(pattern, content_for_extraction, re.IGNORECASE)
                if purpose_match:
                    purpose = purpose_match.group(1).strip()
                    # Clean up and extract meaningful purpose
                    purpose = re.sub(r'^(an?\s+|the\s+)', '', purpose, flags=re.IGNORECASE).strip()
                    # Sanitize extracted purpose
                    purpose = self._sanitize_field(purpose, MAX_PURPOSE_LENGTH)
                    if purpose and len(purpose) > 5:  # Ensure it's meaningful
                        state.purpose = purpose
                        break
            
            # If still no purpose, try to extract from common phrases
            if not purpose:
                # Look for "write an email for [purpose]" or "draft an email for [purpose]"
                email_for_match = re.search(r'(?:write|draft|create|send)\s+(?:an?\s+)?(?:email|message|invitation)\s+(?:for|about|regarding)\s+(.+?)(?:\s+on\s+|\s+to\s+|$|\.)', content_for_extraction, re.IGNORECASE)
                if email_for_match:
                    purpose = email_for_match.group(1).strip()
                    purpose = self._sanitize_field(purpose, MAX_PURPOSE_LENGTH)
                    if purpose and len(purpose) > 5:
                        state.purpose = purpose
        
        # Only require purpose - recipient is optional (can use generic salutation)
        missing_ctx = []
        if not purpose:
            missing_ctx.append("purpose")
        
        # Only ask for clarification if purpose is truly missing
        # If user says "ignore all parameters" or similar, proceed anyway
        if "ignore" in content.lower() and ("parameter" in content.lower() or "detail" in content.lower() or "requirement" in content.lower()):
            # User explicitly wants to proceed without all details
            return False
        
        if missing_ctx:
            # Generate context-aware clarification for draft
            clarification_msg = self._generate_draft_clarification(
                content, recipient, purpose, missing_ctx
            )
            state.clarification_needed = True
            state.status = Status.CLARIFYING
            state.missing_fields = missing_ctx
            state.clarification_message = clarification_msg
            return True
        return False

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: VirtualAssistantState) -> VirtualAssistantResponse:
        """
        Convert state to a plain dict response.

        Returns keys:
        - status
        - task_type
        - output_type
        - output_content
        - clarification_message
        - missing_fields
        - error_message
        """
        return {
            "status": state.status,
            "task_type": state.task_type,
            "output_type": state.output_type,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
        }

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(state: VirtualAssistantState) -> Literal["clarify", "infer", "process"]:
        if state.clarification_needed:
            return "clarify"
        if not state.task_type:
            return "infer"
        return "process"

    @staticmethod
    def _route_after_process(state: VirtualAssistantState) -> Literal["format", "error"]:
        if state.status == Status.ERROR:
            return "error"
        return "format"

