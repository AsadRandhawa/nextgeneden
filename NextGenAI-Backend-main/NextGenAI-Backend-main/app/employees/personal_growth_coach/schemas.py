"""
Personal Growth Coach Agent - State Schemas

Pydantic models for Personal Growth Coach agent state management,
input validation, and output formatting.
"""

from typing import Optional, List, Any, Annotated, Dict
import operator
from pydantic import BaseModel, Field, field_validator
from enum import Enum


def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old


class TaskType(str, Enum):
    """Valid task types for Personal Growth Coach."""

    DAILY_PLAN = "daily_plan"
    CHECKLIST = "checklist"
    ROUTINE = "routine"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class PersonalGrowthCoachState(BaseModel):
    """
    Main state schema for Personal Growth Coach LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        description="Natural language input: coaching request with user goals, time frame, focus areas, etc. Required field.",
    )

    # Extracted Fields (with reducers for persistence)
    user_goals: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="User goals and objectives extracted from input. Required after extraction.",
    )
    time_frame: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Time frame extracted from input: daily, weekly, monthly (optional).",
    )
    focus_areas: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Focus areas extracted from input: health, career, relationships, learning, etc. (optional).",
    )
    current_habits: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Existing habits to build on extracted from input (optional).",
    )
    challenges: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Obstacles or constraints extracted from input (optional).",
    )
    motivation_type: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Motivation type extracted from input: achievement-oriented, process-focused, etc. (optional).",
    )
    preferred_format: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Preferred format extracted from input: detailed, simple, visual, etc. (optional).",
    )

    # Context & History
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    business_name: Optional[str] = Field(None, description="Business name from Brain AI.")
    business_context: Optional[Dict[str, Any]] = Field(None, description="Business context from Brain AI.")
    history: Annotated[List[Dict[str, str]], operator.add] = Field(
        default_factory=list, description="Conversation history."
    )

    # Processing Fields
    validated: bool = Field(
        False, description="Whether input validation has passed."
    )
    input_extracted: bool = Field(
        False, description="Whether input details have been extracted."
    )
    task_type: Optional[TaskType] = Field(
        None,
        description="Type of task to perform: daily_plan, checklist, or routine. "
        "If not provided, will be inferred from input.",
    )
    inferred_task_type: Optional[TaskType] = Field(
        None, description="Task type inferred from input if not explicitly provided."
    )
    clarification_needed: bool = Field(
        False, description="Whether clarification is required from user."
    )
    clarification_message: Optional[str] = Field(
        None, description="Message to request clarification from user."
    )
    missing_fields: Optional[List[str]] = Field(
        None, description="List of missing required fields."
    )

    # Output Fields
    output_content: Optional[str] = Field(
        None, description="Final formatted output content (markdown format)."
    )

    # Status Fields
    status: Status = Field(
        default=Status.PENDING,
        description="Current processing status of the agent.",
    )
    error_message: Optional[str] = Field(
        None, description="User-friendly error message if processing fails."
    )

    @field_validator("input")
    @classmethod
    def validate_input_not_empty(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        if v:
            return v.strip()
        return ""

    @field_validator("task_type", mode="before")
    @classmethod
    def validate_task_type(cls, v) -> Optional[TaskType]:
        """Validate task_type is one of the allowed values."""
        if v is None:
            return None
        if isinstance(v, str):
            v = v.lower().strip()
            try:
                return TaskType(v)
            except ValueError:
                raise ValueError(
                    f"Invalid task_type '{v}'. Must be one of: daily_plan, checklist, routine."
                )
        return v

    class Config:
        """Pydantic configuration."""

        use_enum_values = True
        validate_assignment = True
        extra = "allow" # Changed from forbid to allow extra fields like task_type in Input


class PersonalGrowthCoachInput(BaseModel):
    """
    Input model for Personal Growth Coach agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        description="Natural language input: coaching request. "
        "Examples: 'Create a daily plan to improve my productivity' or "
        "'Create a checklist for starting a fitness routine' or "
        "'Create a morning routine to boost energy'.",
    )
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    business_name: Optional[str] = Field(None, description="Business name from Brain AI.")
    business_context: Optional[Dict[str, Any]] = Field(None, description="Business context from Brain AI.")
    task_type: Optional[str] = None

    @field_validator("input")
    @classmethod
    def validate_input(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        if v:
            return v.strip()
        return ""
