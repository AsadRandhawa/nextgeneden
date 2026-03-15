"""
Virtual Assistant Agent - State Schemas

Pydantic models for Virtual Assistant agent state management,
input validation, and output formatting.
"""

import operator
from typing import Optional, List, Dict, Any, Annotated
from pydantic import BaseModel, Field, field_validator, ConfigDict
from enum import Enum

def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old

# Constants for validation
MIN_CONTENT_LENGTH = 10
MAX_CONTENT_LENGTH = 50000
MAX_RECIPIENT_LENGTH = 200
MAX_PURPOSE_LENGTH = 500


def _validate_content_length(v: str) -> str:
    """
    Shared content validation logic.
    
    Args:
        v: Content string to validate
        
    Returns:
        Stripped content string
        
    Raises:
        ValueError: If content is empty, too short, or too long
    """
    if not v:
        # Allow empty content - will be handled with clarification message
        return ""
    if len(v.strip()) > MAX_CONTENT_LENGTH:
        raise ValueError(f"Content too long (max {MAX_CONTENT_LENGTH} characters).")
    return v.strip()


class TaskType(str, Enum):
    """Valid task types for Virtual Assistant."""

    SUMMARY = "summary"
    TASK_LIST = "task_list"
    DRAFT = "draft"
    NOTION_TASKS = "notion_tasks"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class VirtualAssistantState(BaseModel):
    """
    Main state schema for Virtual Assistant LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields
    content: str = Field(
        ...,
        description="Text or document content to process. Required field.",
        min_length=0,  # Allow empty - will be handled with clarification
        max_length=50000,
    )
    user_id: str = "default"
    session_id: str = "default"
    business_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Business name from Brain AI."
    )
    business_context: Annotated[Optional[Dict[str, Any]], merge_not_none] = Field(
        None, description="Business context from Brain AI."
    )
    
    # Processing state - Removed merge_not_none to allow task reset each turn
    task_type: Optional[TaskType] = Field(
        None,
        description="Type of task to perform: summary, task_list, or draft. If not provided, will be inferred from content.",
    )
    recipient: Annotated[Optional[str], merge_not_none] = Field(
        None, 
        description="Who the output is for (used for drafts).",
        max_length=MAX_RECIPIENT_LENGTH,
    )
    purpose: Annotated[Optional[str], merge_not_none] = Field(
        None, 
        description="What the output should achieve (used for drafts).",
        max_length=MAX_PURPOSE_LENGTH,
    )

    # Memory & Context
    history: Annotated[List[Dict[str, str]], operator.add] = Field(default_factory=list)

    # Processing Fields
    validated: bool = Field(
        False, description="Whether input validation has passed."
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
    inferred_task_type: Optional[TaskType] = Field(
        None, description="Task type inferred from content if not provided."
    )
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = Field(
        None, description="List of multiple task types when user requests multiple outputs (e.g., ['summary', 'task_list', 'draft'])."
    )

    # Output Fields
    output_type: Optional[str] = Field(
        None, description="Type of output generated (summary, task_list, draft, scheduling)."
    )
    output_content: Optional[str] = Field(
        None, description="Final formatted output content."
    )
    status: Status = Field(
        default=Status.PENDING,
        description="Current processing status of the agent.",
    )
    error_message: Optional[str] = Field(
        None, description="User-friendly error message if processing fails."
    )

    @field_validator("content")
    @classmethod
    def validate_content_not_empty(cls, v: str) -> str:
        """Validate content is not empty or whitespace only."""
        return _validate_content_length(v)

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
                    f"Invalid task_type '{v}'. Must be one of: summary, task_list, draft, notion_tasks."
                )
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore"
    )


class VirtualAssistantInput(BaseModel):
    """
    Input model for Virtual Assistant agent.

    Used for validating user inputs before creating state.
    """

    content: str = Field(
        ...,
        description="Text or document content to process.",
        min_length=0,  # Allow empty - will be handled with clarification
        max_length=50000,
    )
    user_id: str = "default"
    session_id: str = "default"
    business_name: Optional[str] = Field(None, description="Business name from Brain AI.")
    business_context: Optional[Dict[str, Any]] = Field(None, description="Business context from Brain AI.")
    task_type: Optional[str] = Field(
        None,
        description="Type of task: summary, task_list, or draft.",
    )
    recipient: Optional[str] = Field(
        None, 
        description="Who the output is for (used for drafts).",
        max_length=MAX_RECIPIENT_LENGTH,
    )
    purpose: Optional[str] = Field(
        None, 
        description="What the output should achieve (used for drafts).",
        max_length=MAX_PURPOSE_LENGTH,
    )

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        """Validate content is meaningful."""
        return _validate_content_length(v)

    @field_validator("task_type")
    @classmethod
    def validate_task_type(cls, v: Optional[str]) -> Optional[str]:
        """Validate task_type if provided."""
        if v is None:
            return None
        v = v.lower().strip()
        valid_types = ["summary", "task_list", "draft", "notion_tasks"]
        if v not in valid_types:
            raise ValueError(
                f"Invalid task_type '{v}'. Must be one of: {', '.join(valid_types)}."
            )
        return v
