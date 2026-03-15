"""
LangChain OpenAI client wrapper for the Recruiter agent.

Notes:
- Backend-agnostic (no web framework dependencies)
- Uses LangChain's ChatOpenAI instead of the OpenAI SDK directly
- Reads API key from environment: OPENAI_API_KEY
"""

import logging
import os
import re
import time
from functools import wraps
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langsmith.run_helpers import traceable


load_dotenv()
logger = logging.getLogger(__name__)

# Retry configuration (configurable via environment variables)
MAX_RETRIES = int(os.getenv("RECRUITER_LLM_MAX_RETRIES", "3"))
RETRY_DELAY = float(os.getenv("RECRUITER_LLM_RETRY_DELAY", "1.0"))
RETRY_MAX_DELAY = float(os.getenv("RECRUITER_LLM_RETRY_MAX_DELAY", "10.0"))

# Validate retry configuration
if MAX_RETRIES < 1:
    MAX_RETRIES = 1
if RETRY_DELAY < 0.1:
    RETRY_DELAY = 0.1
if RETRY_MAX_DELAY < RETRY_DELAY:
    RETRY_MAX_DELAY = RETRY_DELAY


def _sanitize_error_message(message: str, api_key: Optional[str] = None) -> str:
    """
    Remove API keys and sensitive information from error messages.

    Args:
        message: Error message to sanitize.
        api_key: Optional API key to mask.

    Returns:
        Sanitized error message.
    """
    if api_key:
        message = message.replace(api_key, "***REDACTED***")
    # Mask OpenAI API key patterns
    message = re.sub(r'sk-[a-zA-Z0-9]{32,}', 'sk-***REDACTED***', message)
    return message


def retry_on_failure(max_retries: int = MAX_RETRIES, delay: float = RETRY_DELAY):
    """
    Simple retry decorator for LLM calls with exponential backoff.

    Args:
        max_retries: Maximum number of retry attempts.
        delay: Initial delay in seconds (exponential backoff applied).
    """
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            last_exception = None
            api_key = kwargs.get("api_key") or (args[0].api_key if args and hasattr(args[0], "api_key") else None)
            
            for attempt in range(max_retries):
                try:
                    return func(*args, **kwargs)
                except (ValueError, RuntimeError, ConnectionError, TimeoutError) as e:
                    last_exception = e
                    if attempt < max_retries - 1:
                        wait_time = min(delay * (2 ** attempt), RETRY_MAX_DELAY)  # Cap at max delay
                        sanitized_error = _sanitize_error_message(str(e), api_key)
                        logger.warning(
                            f"LLM call failed (attempt {attempt + 1}/{max_retries}): {sanitized_error}. "
                            f"Retrying in {wait_time:.2f}s..."
                        )
                        time.sleep(wait_time)
                    else:
                        sanitized_error = _sanitize_error_message(str(e), api_key)
                        logger.error(f"LLM call failed after {max_retries} attempts: {sanitized_error}")
            raise last_exception
        return wrapper
    return decorator


class GPTClient:
    """Wrapper around LangChain's ChatOpenAI for GPT-style chat completions."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        timeout: int = 60,
    ) -> None:
        # Read OPENAI_API_KEY from environment
        self.api_key = api_key or os.getenv("OPENAI_API_KEY")
        if not self.api_key:
            raise ValueError(
                "API key not found. Set OPENAI_API_KEY in the environment."
            )

        # Load model/params from env with sensible defaults
        # Normalize model name to lowercase (OpenAI model names are case-sensitive and lowercase)
        model_from_env = os.getenv("LLM_MODEL")
        if model_from_env:
            model_from_env = model_from_env.lower().strip()
        self.model = model or model_from_env or "gpt-4o-mini"
        self.temperature = (
            temperature
            if temperature is not None
            else _float_env("LLM_TEMPERATURE", default=0.7)
        )
        self.max_tokens = (
            max_tokens
            if max_tokens is not None
            else _int_env("LLM_MAX_TOKENS", default=1500)
        )
        self.timeout = timeout

    def chat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Send a chat completion request using LangChain's ChatOpenAI.

        Args:
            messages: List of messages with roles: system|user|assistant.
            model: Override model name (default: init model).
            temperature: Override temperature.
            max_tokens: Override max tokens.

        Returns:
            Dict with keys: content, usage (if available), raw (AIMessage)
        """
        model_name = model or self.model
        temp = temperature if temperature is not None else self.temperature
        max_toks = max_tokens if max_tokens is not None else self.max_tokens
        lc_messages = _to_langchain_messages(messages)

        @traceable(run_type="llm", name="gpt_client.chat")
        @retry_on_failure(max_retries=MAX_RETRIES, delay=RETRY_DELAY)
        def _do_chat(payload_messages, payload_model, payload_temp, payload_max_toks, api_key):
            llm = ChatOpenAI(
                api_key=api_key,
                model=payload_model,
                temperature=payload_temp,
                max_tokens=payload_max_toks,
                timeout=self.timeout,
            )

            try:
                ai_message: AIMessage = llm.invoke(payload_messages)
            except Exception as e:
                sanitized_error = _sanitize_error_message(str(e), api_key)
                logger.error(f"ChatOpenAI completion failed: {sanitized_error}")
                raise ValueError(f"Chat completion failed: {sanitized_error}") from e

            metadata = getattr(ai_message, "response_metadata", {}) or {}
            usage = metadata.get("token_usage") or metadata.get("usage")
            return {
                "content": ai_message.content,
                "usage": usage,
                "raw": ai_message,
            }

        return _do_chat(lc_messages, model_name, temp, max_toks, self.api_key)


def _to_langchain_messages(messages: List[Dict[str, str]]) -> List[BaseMessage]:
    """Convert simple role/content dicts to LangChain message objects."""
    converted = []
    for message in messages:
        role = (message.get("role") or "").lower()
        content = message.get("content", "")
        if role == "system":
            converted.append(SystemMessage(content=content))
        elif role == "user":
            converted.append(HumanMessage(content=content))
        elif role == "assistant":
            converted.append(AIMessage(content=content))
        else:
            raise ValueError(f"Unsupported role for message: {role}")
    return converted


def _float_env(key: str, default: float) -> float:
    """Read float value from env with fallback."""
    val = os.getenv(key)
    if val is None:
        return default
    try:
        return float(val)
    except ValueError:
        logger.warning("Invalid float for %s: %s. Using default %s.", key, val, default)
        return default


def _int_env(key: str, default: int) -> int:
    """Read int value from env with fallback."""
    val = os.getenv(key)
    if val is None:
        return default
    try:
        return int(val)
    except ValueError:
        logger.warning("Invalid int for %s: %s. Using default %s.", key, val, default)
        return default

