"""
Data Analyst Agent - LLM Client Wrapper.

Wraps the GPTClient to provide specific chat functionality for the Data Analyst Agent.
"""

import logging
import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langsmith.run_helpers import traceable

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
    ) -> None:
        # Read OPENAI_API_KEY from environment
        self.api_key = api_key or os.getenv("OPENAI_API_KEY")
        if not self.api_key:
            raise ValueError(
                "API key not found. Set OPENAI_API_KEY in the environment."
            )

        # Load model/params from env with sensible defaults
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

    async def achat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Send an asynchronous chat completion request using LangChain's ChatOpenAI.
        """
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
        except Exception as e:
            logger.error("ChatOpenAI async completion failed: %s", str(e))
            raise ValueError(f"Async chat completion failed: {str(e)}") from e

        metadata = getattr(ai_message, "response_metadata", {}) or {}
        usage = metadata.get("token_usage") or metadata.get("usage")
        return {
            "content": ai_message.content,
            "usage": usage,
            "raw": ai_message,
        }

    def chat(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Send a chat completion request using LangChain's ChatOpenAI.
        """
        model_name = model or self.model
        temp = temperature if temperature is not None else self.temperature
        max_toks = max_tokens if max_tokens is not None else self.max_tokens
        lc_messages = _to_langchain_messages(messages)

        @traceable(run_type="llm", name="gpt_client.chat")
        def _do_chat(payload_messages, payload_model, payload_temp, payload_max_toks):
            llm = ChatOpenAI(
                api_key=self.api_key,
                model=payload_model,
                temperature=payload_temp,
                max_tokens=payload_max_toks,
                timeout=self.timeout,
            )

            try:
                ai_message: AIMessage = llm.invoke(payload_messages)
            except Exception as e:
                logger.error("ChatOpenAI completion failed: %s", str(e))
                raise ValueError(f"Chat completion failed: {str(e)}") from e

            metadata = getattr(ai_message, "response_metadata", {}) or {}
            usage = metadata.get("token_usage") or metadata.get("usage")
            return {
                "content": ai_message.content,
                "usage": usage,
                "raw": ai_message,
            }

        return _do_chat(lc_messages, model_name, temp, max_toks)


class DataAnalystChat:
    """Wrapper for GPTClient specific to Data Analyst Agent."""

    def __init__(self, client: GPTClient):
        self.client = client

    async def chat(self, messages: List[Dict[str, str]], **kwargs) -> Dict[str, Any]:
        """
        Send a chat request to the LLM.
        
        Args:
            messages: List of message dictionaries.
            **kwargs: Additional arguments for the client (e.g., max_tokens, temperature).
            
        Returns:
            Dict containing the response content and usage.
        """
        try:
            return await self.client.achat(messages, **kwargs)
        except Exception as e:
            logger.error(f"Error in DataAnalystChat: {e}")
            raise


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
