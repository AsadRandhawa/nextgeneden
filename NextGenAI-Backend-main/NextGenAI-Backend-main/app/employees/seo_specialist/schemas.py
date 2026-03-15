"""
SEO Specialist Agent - State Schemas

Pydantic models for SEO Specialist agent state management,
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
MIN_INPUT_LENGTH = 0  # Allow empty - will be handled with clarification message
MAX_INPUT_LENGTH = 50000


def _validate_input_length(v: str) -> str:
    """
    Shared input validation logic.
    
    Args:
        v: Input string to validate
        
    Returns:
        Stripped input string
        
    Raises:
        ValueError: If input is too long
    """
    if not v:
        # Allow empty content - will be handled with clarification message
        return ""
    v_stripped = v.strip()
    if len(v_stripped) > MAX_INPUT_LENGTH:
        raise ValueError(f"Input too long (max {MAX_INPUT_LENGTH} characters).")
    return v_stripped


class TaskType(str, Enum):
    """Valid task types for SEO Specialist."""

    KEYWORD_RESEARCH = "keyword_research"
    CONTENT_PLAN = "content_plan"
    OPTIMIZATION = "optimization"
    FULL_STRATEGY = "full_strategy"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class SEOSpecialistState(BaseModel):
    """
    Main state schema for SEO Specialist LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        description="Natural language input: topic or SEO request for SEO analysis. Required field.",
        min_length=0,  # Allow empty - will be handled with clarification message
        max_length=MAX_INPUT_LENGTH,
    )
    user_id: str = "default"
    session_id: str = "default"

    # Extracted Fields (extracted from input)
    website_or_topic: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Topic or SEO request extracted from input. Required after extraction.",
    )
    target_market: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Target market or audience extracted from input (optional)."
    )
    region: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Target region or geographic area extracted from input (optional)."
    )

    # Memory & Context
    history: Annotated[List[Dict[str, str]], operator.add] = Field(default_factory=list)
    
    # Brain AI Context (shared across all agents)
    business_name: Optional[str] = Field(
        None, description="Business name extracted from chat (shared memory)."
    )
    business_context: Optional[Dict[str, Optional[str]]] = Field(
        None, description="Business context extracted from chat (shared memory)."
    )

    # Processing Fields
    task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None,
        description="Type of task to perform: keyword_research, content_plan, optimization, or full_strategy. "
        "If not provided, will be inferred from input.",
    )
    inferred_task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None, description="Task type inferred from input if not explicitly provided."
    )
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = Field(
        None, description="List of multiple task types when user requests multiple outputs (e.g., ['keyword_research', 'content_plan', 'optimization'])."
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
        """Validate input is not empty or whitespace only."""
        return _validate_input_length(v)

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
                    f"Invalid task_type '{v}'. Must be one of: keyword_research, content_plan, optimization, full_strategy."
                )
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )


class SEOSpecialistInput(BaseModel):
    """
    Input model for SEO Specialist agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        description="Natural language input: topic or SEO request for SEO analysis. "
        "Examples: 'SEO strategy for digital marketing agency' or 'Keywords for online courses'.",
        min_length=0,  # Allow empty - will be handled with clarification message
        max_length=MAX_INPUT_LENGTH,
    )
    user_id: str = "default"
    session_id: str = "default"
    business_name: Optional[str] = None
    business_context: Optional[Dict[str, Any]] = None
    task_type: Optional[str] = None

    @field_validator("input")
    @classmethod
    def validate_input(cls, v: str) -> str:
        """Validate input is meaningful."""
        return _validate_input_length(v)

    model_config = ConfigDict(
        validate_assignment=True,
        extra="ignore",
    )

