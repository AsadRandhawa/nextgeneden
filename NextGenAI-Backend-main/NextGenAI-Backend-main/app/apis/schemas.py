"""
API Request/Response Schemas.

Pydantic schemas for API request and response validation.
"""

from typing import Optional, List
from pydantic import BaseModel, Field


class AgentInfo(BaseModel):
    """Agent information schema."""

    id: str = Field(..., description="Agent identifier (snake_case)")
    name: str = Field(..., description="Agent display name")
    description: str = Field(..., description="Agent description")
    task_types: List[str] = Field(..., description="List of supported task types")
    active: bool = Field(default=False, description="Whether agent is currently active")


class ChatRequest(BaseModel):
    """Chat request schema."""

    message: str = Field(..., description="User message", min_length=1)
    agent_id: Optional[str] = Field(
        None, description="Specific agent ID to use (optional, uses Supervisor if not provided)"
    )
    user_id: Optional[str] = Field(
        "default", description="User identifier for session management"
    )
    session_id: Optional[str] = Field(
        None, description="Session identifier for conversation continuity"
    )


class ChatResponse(BaseModel):
    """Chat response schema."""

    status: str = Field(..., description="Response status (completed, error, clarification_needed)")
    content: Optional[str] = Field(None, description="Agent response content")
    agent_id: Optional[str] = Field(None, description="Agent that processed the request")
    clarification_message: Optional[str] = Field(None, description="Clarification request if needed")
    error_message: Optional[str] = Field(None, description="Error message if status is error")
    request_id: Optional[str] = Field(None, description="Request correlation ID")
    remaining: Optional[int] = Field(None, description="Credits remaining after request")


class AgentToggleRequest(BaseModel):
    """Agent activation/deactivation request schema."""

    active: bool = Field(..., description="Whether to activate (true) or deactivate (false) the agent")


class AgentToggleResponse(BaseModel):
    """Agent toggle response schema."""

    agent_id: str = Field(..., description="Agent identifier")
    active: bool = Field(..., description="New activation status")
    message: str = Field(..., description="Status message")
