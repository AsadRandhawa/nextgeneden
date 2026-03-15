"""
Social Media Manager Agent - State Schemas

Pydantic models for Social Media Manager agent state management,
input validation, and output formatting.
"""

import operator
from typing import Optional, List, Dict, Any, Annotated
from pydantic import BaseModel, Field, field_validator
from enum import Enum


def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old


class TaskType(str, Enum):
    """Supported task types for Social Media Manager."""

    CAPTIONS = "captions"
    CALENDAR = "calendar"
    IMAGE_PROMPTS = "image_prompts"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    PROCESSING = "processing"
    CLARIFYING = "clarifying"
    COMPLETED = "completed"
    ERROR = "error"


class SocialMediaManagerState(BaseModel):
    """Internal state for the Social Media Manager Agent LangGraph workflow."""

    # Input fields
    input: str
    user_id: str = "default"
    session_id: str = "default"
    business_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Business name from Brain AI."
    )
    business_context: Annotated[Optional[Dict[str, Any]], merge_not_none] = Field(
        None, description="Business context from Brain AI."
    )

    # Extracted fields (with reducers to persist across turns)
    topic: Annotated[Optional[str], merge_not_none] = None
    platform: Annotated[Optional[str], merge_not_none] = None
    tone: Annotated[Optional[str], merge_not_none] = None
    media_details: Annotated[Optional[str], merge_not_none] = None

    # Conversation history (appends across turns)
    history: Annotated[List[Dict[str, str]], operator.add] = Field(default_factory=list)

    # Processing state - Removed merge_not_none to allow task reset each turn
    task_type: Optional[TaskType] = None
    inferred_task_type: Optional[TaskType] = None
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = None
    status: Status = Status.PENDING

    # Validation & Clarification (reset each turn)
    validated: bool = False
    input_extracted: bool = False
    clarification_needed: bool = False
    missing_fields: List[str] = Field(default_factory=list)
    clarification_message: Optional[str] = None

    # Output (reset each turn)
    output_content: Optional[str] = None
    error_message: Optional[str] = None
    request_id: Optional[str] = None

    class Config:
        """Pydantic configuration."""

        use_enum_values = True
        extra = "ignore"


class SocialMediaManagerInput(BaseModel):
    """External input model for the Social Media Manager API."""

    input: str = Field(..., min_length=1, max_length=10000)
    user_id: str = "default"
    session_id: str = "default"
    business_name: Optional[str] = None
    business_context: Optional[Dict[str, Any]] = None
    task_type: Optional[str] = None

    @field_validator("input")
    @classmethod
    def validate_input_not_empty(cls, v):
        """Ensure input is not just whitespace."""
        if not v.strip():
            raise ValueError("Input cannot be empty or whitespace")
        return v.strip()

    @field_validator("task_type")
    @classmethod
    def validate_task_type(cls, v):
        """Validate task_type if provided."""
        if v is None:
            return v
        v_lower = v.lower().strip()
        if v_lower not in [t.value for t in TaskType]:
            raise ValueError(
                f"Invalid task_type. Must be one of: {[t.value for t in TaskType]}"
            )
        return v_lower
