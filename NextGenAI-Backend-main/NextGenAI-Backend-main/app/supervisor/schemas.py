"""
Supervisor Agent - State Schemas

Pydantic models for Supervisor agent state management,
input validation, and output formatting.
"""

from typing import Optional, Dict, Any
from pydantic import BaseModel, Field, field_validator
from enum import Enum


class Status(str, Enum):
    """Supervisor processing status."""

    PENDING = "pending"
    CLASSIFYING = "classifying"
    ROUTING = "routing"
    EXECUTING = "executing"
    COMPLETED = "completed"
    ERROR = "error"
    CLARIFYING = "clarifying"


class SupervisorState(BaseModel):
    """
    Main state schema for Supervisor LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields
    user_input: str = Field(
        ...,
        description="Natural language request from user. Required field.",
    )
    correlation_id: Optional[str] = Field(
        None,
        description="Correlation ID for request tracking and observability.",
    )
    user_id: str = Field(
        default="default",
        description="User identifier for shared context.",
    )
    business_name: Optional[str] = Field(
        None,
        description="Customer's business name from Brain AI.",
    )
    business_context: Optional[Dict[str, Any]] = Field(
        None,
        description="Additional business context from Brain AI.",
    )

    # Classification Fields
    capability_validated: bool = Field(
        False,
        description="Whether capability check has been performed.",
    )
    is_in_scope: Optional[bool] = Field(
        None,
        description="Whether the task is within scope of 12 NXTGENAI Employees.",
    )
    selected_agent: Optional[str] = Field(
        None,
        description="Name of the selected agent to handle the task.",
    )
    routing_confidence: Optional[float] = Field(
        None,
        description="Confidence score for routing decision (0.0-1.0).",
    )
    routing_reason: Optional[str] = Field(
        None,
        description="Reason why this agent was selected.",
    )
    keyword_match_found: bool = Field(
        False,
        description="Whether keyword matching found a high-confidence match.",
    )

    # Agent Execution Fields
    agent_input: Optional[Dict[str, Any]] = Field(
        None,
        description="Mapped input for the selected agent (agent-specific format).",
    )
    agent_result: Optional[Dict[str, Any]] = Field(
        None,
        description="Result from the selected agent execution.",
    )

    # Status Fields
    status: Status = Field(
        default=Status.PENDING,
        description="Current processing status of the supervisor.",
    )
    clarification_needed: bool = Field(
        False,
        description="Whether clarification is required from user.",
    )
    clarification_message: Optional[str] = Field(
        None,
        description="Message to request clarification from user.",
    )
    error_message: Optional[str] = Field(
        None,
        description="User-friendly error message if processing fails.",
    )

    @field_validator("user_input")
    @classmethod
    def validate_user_input(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        if v:
            return v.strip()
        return ""

    @field_validator("routing_confidence")
    @classmethod
    def validate_confidence(cls, v: Optional[float]) -> Optional[float]:
        """Ensure confidence is between 0.0 and 1.0."""
        if v is not None:
            if v < 0.0:
                return 0.0
            if v > 1.0:
                return 1.0
        return v

    class Config:
        """Pydantic configuration."""

        use_enum_values = True
        validate_assignment = True
        extra = "forbid"


class SupervisorInput(BaseModel):
    """
    Input model for Supervisor agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input.
    """

    user_input: str = Field(
        ...,
        description="Natural language request from user. "
        "Examples: 'Write a Facebook ad for my coffee shop' or "
        "'Create a job posting for Senior Python Developer' or "
        "'Summarise this document'.",
    )
    user_id: str = Field(
        default="default",
        description="User identifier for shared context.",
    )
    business_name: Optional[str] = Field(
        None,
        description="Customer's business name from Brain AI.",
    )
    business_context: Optional[Dict[str, Any]] = Field(
        None,
        description="Additional business context from Brain AI.",
    )

    @field_validator("user_input")
    @classmethod
    def validate_user_input(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        if v:
            return v.strip()
        return ""

