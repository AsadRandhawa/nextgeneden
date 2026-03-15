"""
Agent Execution Wrapper with Timeout Protection.

V1 SAFEGUARD: Prevents agents from hanging indefinitely.
Every agent execution has a hard timeout (10-15 seconds).
If timeout is reached, returns graceful fallback response instead of error.

This ensures:
- No hangs (system always responds)
- Graceful degradation (user gets helpful message)
- Predictable behavior (timeout is enforced)
"""

import asyncio
import logging
import os
from typing import Callable, Dict, Any, Optional

from .constants import (
    AGENT_EXECUTION_TIMEOUT,
    EMAIL_SEQUENCE_TIMEOUT,
    EMAIL_MARKETER_TIMEOUT,
    TIMEOUT_FALLBACK_MESSAGE,
)

logger = logging.getLogger(__name__)


def _determine_timeout(inputs: Dict[str, Any], agent_id: Optional[str] = None) -> float:
    """
    Determine appropriate timeout based on agent and task type.
    
    Priority order:
    1. Email sequence tasks (most time-consuming: 3 variations × 5-7 emails each) → 30s
    2. Email marketer agent other tasks (newsletters, subject lines) → 20s
    3. Other agents/tasks → 12s (default)
    
    Args:
        inputs: Input dictionary (may contain task_type, input, message, etc.)
        agent_id: Agent identifier (e.g., "email_marketer")
    
    Returns:
        Timeout in seconds
    """
    # FIRST: Check for email sequence task type or keywords (highest priority - most time-consuming)
    task_type = inputs.get("task_type") or inputs.get("inferred_task_type") or ""
    if isinstance(task_type, str) and "email_sequence" in task_type.lower():
        logger.debug(f"Using extended timeout ({EMAIL_SEQUENCE_TIMEOUT}s) for email_sequence task")
        return EMAIL_SEQUENCE_TIMEOUT
    
    # Check inputs for email sequence keywords if task_type not explicitly set
    user_input = (inputs.get("input") or inputs.get("message") or "").lower()
    if "email sequence" in user_input or "email sequences" in user_input:
        logger.debug(f"Detected email sequence in input, using extended timeout ({EMAIL_SEQUENCE_TIMEOUT}s)")
        return EMAIL_SEQUENCE_TIMEOUT
    
    # SECOND: Check for email marketer agent (newsletters, subject lines also need more time)
    if agent_id == "email_marketer":
        logger.debug(f"Using extended timeout ({EMAIL_MARKETER_TIMEOUT}s) for email_marketer agent")
        return EMAIL_MARKETER_TIMEOUT
    
    # Default timeout for other agents/tasks
    return AGENT_EXECUTION_TIMEOUT


def execute_with_timeout(
    agent_func: Callable[[Dict[str, Any]], Dict[str, Any]],
    inputs: Dict[str, Any],
    timeout: Optional[float] = None,
    agent_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Execute agent with hard timeout and graceful fallback.
    
    V1 SAFEGUARD RULE 1: Agents must never hang.
    
    Wraps agent.process() with asyncio.wait_for() to enforce timeout.
    If timeout is reached, returns graceful fallback response instead of error.
    
    Automatically determines timeout based on agent_id and task_type:
    - Email sequences: 30 seconds (generates 3 variations × 5-7 emails)
    - Email marketer (other tasks): 20 seconds (newsletters, subject lines)
    - Other agents: 12 seconds (default)
    
    Args:
        agent_func: Agent's process() method (sync function)
        inputs: Input dictionary for agent (may contain task_type, input, etc.)
        timeout: Maximum execution time in seconds (optional, auto-detected if None)
        agent_id: Agent identifier (e.g., "email_marketer") for timeout determination
    
    Returns:
        Agent response dictionary with status and content.
        On timeout: Returns graceful fallback response with status="timeout".
    
    Example:
        >>> agent = EmailMarketerAgent()
        >>> result = execute_with_timeout(agent.process, {"input": "..."}, agent_id="email_marketer")
        >>> # Returns agent response or timeout fallback
    """
    req_id = inputs.get("request_id") or inputs.get("user_id", "unknown")
    
    # Auto-determine timeout if not explicitly provided
    if timeout is None:
        timeout = _determine_timeout(inputs, agent_id)
    
    async def _async_execution():
        """Run agent in async context for timeout control."""
        try:
            # Run sync agent.process() in thread pool
            # This allows us to use asyncio.wait_for() for timeout
            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(None, agent_func, inputs)
            return result
        except asyncio.CancelledError:
            # Timeout occurred - raise to be caught by wait_for
            logger.warning(f"[req_id={req_id}] Agent execution cancelled due to timeout")
            raise
        except Exception as e:
            # Other errors - re-raise to be handled by outer try/except
            logger.error(f"[req_id={req_id}] Agent execution error: {e}", exc_info=True)
            raise
    
    try:
        # Hard timeout: abort if exceeds timeout seconds
        logger.debug(f"[req_id={req_id}] Starting agent execution with {timeout}s timeout")
        result = asyncio.run(
            asyncio.wait_for(_async_execution(), timeout=timeout)
        )
        logger.debug(f"[req_id={req_id}] Agent execution completed successfully")
        return result
    
    except asyncio.TimeoutError:
        # GRACEFUL FALLBACK - not an error
        # This is the expected behavior when timeout occurs
        logger.warning(
            f"[req_id={req_id}] Agent execution timed out after {timeout}s. "
            f"Returning graceful fallback response."
        )
        return _get_timeout_fallback_response(inputs)
    
    except Exception as e:
        # Other errors - return graceful error response
        logger.error(f"[req_id={req_id}] Agent execution failed: {e}", exc_info=True)
        return _get_error_fallback_response(str(e), inputs)


def _get_timeout_fallback_response(inputs: Dict[str, Any]) -> Dict[str, Any]:
    """
    Return graceful fallback response when timeout occurs.
    
    V1 SAFEGUARD: Fallback response must:
    - Clearly state inability to complete the request
    - Explain briefly why (time constraints)
    - Offer safe alternative actions
    
    Args:
        inputs: Original input dictionary (for extracting context)
    
    Returns:
        Fallback response dictionary with status="timeout"
    """
    user_input = inputs.get("input") or inputs.get("content", "")[:100]
    req_id = inputs.get("request_id") or inputs.get("user_id", "unknown")
    
    return {
        "status": "timeout",
        "output_content": TIMEOUT_FALLBACK_MESSAGE,
        "clarification_needed": False,
        "clarification_message": None,
        "missing_fields": [],
        "error_message": None,
        "request_id": req_id,
        # Agent-specific fields (set to None for timeout)
        "task_type": None,
        "output_type": None,
    }


def _get_error_fallback_response(error_msg: str, inputs: Dict[str, Any]) -> Dict[str, Any]:
    """
    Return graceful error response for unexpected errors.
    
    Args:
        error_msg: Error message (sanitized)
        inputs: Original input dictionary
    
    Returns:
        Error response dictionary with status="error"
    """
    req_id = inputs.get("request_id") or inputs.get("user_id", "unknown")
    
    # Sanitize error message to avoid exposing internal details
    if len(error_msg) > 200:
        error_msg = error_msg[:200] + "..."
    
    return {
        "status": "error",
        "output_content": None,
        "clarification_needed": False,
        "clarification_message": None,
        "missing_fields": [],
        "error_message": "An unexpected error occurred. Please try again or rephrase your request.",
        "request_id": req_id,
        "task_type": None,
        "output_type": None,
    }
