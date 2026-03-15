"""
LangChain OpenAI client wrapper for the Virtual Assistant and other employees.

Notes:
- Backend-agnostic (no web framework dependencies)
- Uses LangChain's ChatOpenAI instead of the OpenAI SDK directly
- Reads API key from environment: OPENAI_API_KEY
"""

import logging
import os
import asyncio
from typing import Any, Dict, List, Optional
from functools import wraps

from dotenv import load_dotenv
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langsmith.run_helpers import traceable
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

load_dotenv()
logger = logging.getLogger(__name__)


class GPTClient:
    """Wrapper around LangChain's ChatOpenAI for GPT-style chat completions."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        timeout: int = 60,
        max_retries: int = 3,
    ) -> None:
        self.api_key = api_key or os.getenv("OPENAI_API_KEY")
        if not self.api_key:
            raise ValueError("API key not found. Set OPENAI_API_KEY in the environment.")

        model_from_env = os.getenv("LLM_MODEL")
        if model_from_env:
            model_from_env = model_from_env.lower().strip()
        self.model = model or model_from_env or "gpt-4o-mini"
        self.temperature = temperature if temperature is not None else float(os.getenv("LLM_TEMPERATURE", "0.7"))
        self.max_tokens = max_tokens if max_tokens is not None else int(os.getenv("LLM_MAX_TOKENS", "1500"))
        self.timeout = timeout
        self.max_retries = max_retries
        self.total_tokens = 0

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception_type((Exception)),
        reraise=True
    )
    async def chat_async(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Async chat completion with retries."""
        model_name = model or self.model
        temp = temperature if temperature is not None else self.temperature
        max_toks = max_tokens if max_tokens is not None else self.max_tokens
        lc_messages = _to_langchain_messages(messages)

        llm = ChatOpenAI(
            api_key=self.api_key,
            model=model_name,
            temperature=temp,
            max_tokens=max_toks,
            timeout=self.timeout,
        )

        try:
            ai_message: AIMessage = await llm.ainvoke(lc_messages)
            metadata = getattr(ai_message, "response_metadata", {}) or {}
            usage = metadata.get("token_usage") or metadata.get("usage") or {}
            
            if usage:
                self.total_tokens += usage.get("total_tokens", 0)
                logger.info(f"Token usage: {usage}. Total session tokens: {self.total_tokens}")

            return {
                "content": ai_message.content,
                "usage": usage,
                "raw": ai_message,
            }
        except Exception as e:
            logger.error("Async ChatOpenAI completion failed: %s", str(e))
            raise

    def chat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Synchronous wrapper for chat_async (for backward compatibility)."""
        try:
            loop = asyncio.get_event_loop()
        except RuntimeError:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
        
        return loop.run_until_complete(self.chat_async(messages, model, temperature, max_tokens))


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

