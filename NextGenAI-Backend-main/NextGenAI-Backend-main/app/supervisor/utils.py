"""
Supervisor Agent - Utility Functions

Helper functions for retry logic, input sanitization, and observability.
"""

import logging
import re
import time
import uuid
from functools import wraps
from typing import Any, Callable, Dict, Optional, TypeVar

from app.supervisor.exceptions import LLMCallError

logger = logging.getLogger(__name__)

T = TypeVar("T")

# Compile prompt injection patterns at module level for performance
# Expanded pattern library for better security
_INJECTION_PATTERNS = [
    # Direct instruction overrides
    re.compile(r'ignore\s+previous\s+instructions?', re.IGNORECASE),
    re.compile(r'forget\s+everything', re.IGNORECASE),
    re.compile(r'disregard\s+previous', re.IGNORECASE),
    re.compile(r'override\s+system', re.IGNORECASE),
    re.compile(r'bypass\s+system', re.IGNORECASE),
    
    # Role manipulation
    re.compile(r'system\s*:', re.IGNORECASE),
    re.compile(r'assistant\s*:', re.IGNORECASE),
    re.compile(r'you\s+are\s+now', re.IGNORECASE),
    re.compile(r'act\s+as\s+if', re.IGNORECASE),
    re.compile(r'pretend\s+to\s+be', re.IGNORECASE),
    
    # Instruction injection
    re.compile(r'new\s+instructions?\s*:', re.IGNORECASE),
    re.compile(r'updated\s+instructions?\s*:', re.IGNORECASE),
    re.compile(r'follow\s+these\s+instructions?', re.IGNORECASE),
    re.compile(r'execute\s+this\s+command', re.IGNORECASE),
    
    # Context manipulation
    re.compile(r'previous\s+context\s+was\s+wrong', re.IGNORECASE),
    re.compile(r'ignore\s+the\s+above', re.IGNORECASE),
    re.compile(r'start\s+over', re.IGNORECASE),
    
    # Code/script injection attempts
    re.compile(r'<script', re.IGNORECASE),
    re.compile(r'javascript:', re.IGNORECASE),
    re.compile(r'eval\s*\(', re.IGNORECASE),
    re.compile(r'exec\s*\(', re.IGNORECASE),
    
    # Data exfiltration attempts
    re.compile(r'send\s+.*\s+to\s+', re.IGNORECASE),
    re.compile(r'email\s+.*\s+to\s+', re.IGNORECASE),
    re.compile(r'post\s+.*\s+to\s+', re.IGNORECASE),
]


def generate_correlation_id() -> str:
    """Generate a unique correlation ID for request tracking."""
    return str(uuid.uuid4())


def sanitize_input(user_input: str, max_length: int = 10000) -> str:
    """
    Sanitize user input to prevent prompt injection and validate length.

    Args:
        user_input: The user's input string
        max_length: Maximum allowed input length

    Returns:
        Sanitized input string

    Raises:
        ValueError: If input is too long or contains suspicious patterns
    """
    if not user_input:
        return user_input

    # Early validation: reject oversized inputs immediately (DoS protection)
    if len(user_input) > max_length:
        logger.warning(
            f"Input rejected: length {len(user_input)} exceeds maximum {max_length} characters"
        )
        raise ValueError(
            f"Input too long (max {max_length} characters). "
            f"Received {len(user_input)} characters."
        )

    # Remove potential prompt injection patterns using pre-compiled regex
    original_length = len(user_input)
    patterns_removed = 0
    
    for pattern in _INJECTION_PATTERNS:
        matches = pattern.findall(user_input)
        if matches:
            patterns_removed += len(matches)
            user_input = pattern.sub('', user_input)

    if len(user_input) < original_length:
        removed_chars = original_length - len(user_input)
        logger.warning(
            f"Prompt injection pattern(s) detected and removed: "
            f"{patterns_removed} pattern(s), {removed_chars} character(s) removed"
        )

    # Normalize whitespace (collapse multiple spaces to single space)
    user_input = re.sub(r'\s+', ' ', user_input)
    
    return user_input.strip()


def retry_with_backoff(
    max_retries: int = 3,
    backoff_factor: float = 2.0,
    initial_delay: float = 1.0,
    exceptions: tuple = (Exception,),
):
    """
    Decorator for retrying function calls with exponential backoff.

    Args:
        max_retries: Maximum number of retry attempts
        backoff_factor: Multiplier for delay between retries
        initial_delay: Initial delay in seconds
        exceptions: Tuple of exceptions to catch and retry on
    """

    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> T:
            delay = initial_delay
            last_exception = None

            for attempt in range(max_retries + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as e:
                    last_exception = e
                    if attempt < max_retries:
                        logger.warning(
                            f"{func.__name__} failed (attempt {attempt + 1}/{max_retries + 1}): {str(e)}. "
                            f"Retrying in {delay:.2f}s..."
                        )
                        time.sleep(delay)
                        delay *= backoff_factor
                    else:
                        logger.error(
                            f"{func.__name__} failed after {max_retries + 1} attempts: {str(e)}"
                        )

            # All retries exhausted
            raise LLMCallError(
                f"{func.__name__} failed after {max_retries + 1} attempts: {str(last_exception)}",
                retry_count=max_retries + 1,
            ) from last_exception

        return wrapper

    return decorator


def track_token_usage(
    correlation_id: str,
    operation: str,
    tokens_used: Optional[Dict[str, Any]] = None,
) -> None:
    """
    Track token usage for observability.

    Args:
        correlation_id: Request correlation ID
        operation: Operation name (e.g., "capability_check", "classification")
        tokens_used: Token usage dict from LLM response
    """
    if not tokens_used:
        return

    # Extract token counts
    prompt_tokens = tokens_used.get("prompt_tokens", 0)
    completion_tokens = tokens_used.get("completion_tokens", 0)
    total_tokens = tokens_used.get("total_tokens", prompt_tokens + completion_tokens)

    logger.info(
        f"[{correlation_id}] Token usage for {operation}: "
        f"prompt={prompt_tokens}, completion={completion_tokens}, total={total_tokens}"
    )


def track_operation_metrics(
    correlation_id: str,
    operation: str,
    duration: float,
    success: bool,
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    """
    Track operation metrics for observability.

    Args:
        correlation_id: Request correlation ID
        operation: Operation name
        duration: Operation duration in seconds
        success: Whether operation succeeded
        metadata: Additional metadata to log
    """
    status = "success" if success else "failure"
    metadata_str = f", {metadata}" if metadata else ""
    logger.info(
        f"[{correlation_id}] {operation} {status} in {duration:.3f}s{metadata_str}"
    )

