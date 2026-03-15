"""
Supervisor Agent - Input Mapper

Maps supervisor input to agent-specific input formats.
Handles differences in input field names across agents.
"""

import logging
from typing import Dict, Optional

logger = logging.getLogger(__name__)


def map_to_agent_input(
    agent_name: str, 
    user_input: str, 
    user_id: str = "default", 
    session_id: str = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> Dict:
    """
    Map supervisor input to agent-specific input format with session support and Brain AI context.
    
    Brain AI context is SHARED across all agents for the same user_id.

    Different agents expect different input field names:
    - Most agents: {"input": user_input, "user_id": ..., "session_id": ...}
    - Virtual Assistant: {"content": user_input, "user_id": ..., "session_id": ...}

    Args:
        agent_name: Name of the agent (e.g., "copywriter", "virtual_assistant")
        user_input: The user's natural language input
        user_id: User identifier for session management
        session_id: Session identifier for conversation continuity
        business_name: Business name from Brain AI (shared across all agents)
        business_context: Business context dict from Brain AI (shared across all agents)

    Returns:
        Dictionary with agent-specific input format including session context and Brain AI data
    """
    agent_name = agent_name.lower().strip()
    
    # Generate session_id if not provided (use user_id as base)
    if not session_id:
        session_id = f"{user_id}_global_session"
    
    # Build base input with session context
    base_input = {
        "input": user_input,
        "user_id": user_id,
        "session_id": session_id,
    }
    
    # Add Brain AI context if available (shared across all agents)
    if business_name:
        base_input["business_name"] = business_name
    if business_context:
        base_input["business_context"] = business_context

    # Virtual Assistant uses "content" instead of "input"
    if agent_name == "virtual_assistant":
        base_input["content"] = base_input.pop("input")

    return base_input

