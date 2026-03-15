"""
Sales Strategist Agent - State Schemas

Pydantic models for Sales Strategist agent state management,
input validation, and output formatting.
"""

import operator
from typing import Optional, List, Dict, Any, Annotated
from pydantic import BaseModel, ConfigDict, Field, field_validator
from enum import Enum

def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old

# Constants for validation
MIN_INPUT_LENGTH = 0  # Allow empty - will be handled with clarification message
MAX_INPUT_LENGTH = 50000

def _validate_input_length(v: str) -> str:
    """
    Shared content validation logic.
    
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
    """Valid task types for Sales Strategist."""

    SALES_SCRIPT = "sales_script"
    PITCH_DECK = "pitch_deck"
    SALES_FRAMEWORK = "sales_framework"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class SalesStrategistState(BaseModel):
    """
    Main state schema for Sales Strategist LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        description="Natural language input describing the sales task. Required field.",
        min_length=0,  # Allow empty - will be handled with clarification message
        max_length=MAX_INPUT_LENGTH,
    )
    user_id: str = "default"
    session_id: str = "default"
    business_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Business name from Brain AI."
    )
    business_context: Annotated[Optional[Dict[str, Any]], merge_not_none] = Field(
        None, description="Business context from Brain AI."
    )

    # Extracted Fields (extracted from natural language input)
    offer_details: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Product/service description extracted from input. MANDATORY field.",
    )
    target_audience: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Customer persona/segment extracted from input (optional)."
    )
    sales_channel: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Sales channel: phone, email, in-person, video, etc. (optional)."
    )
    pricing_structure: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Pricing model, tiers, discounts extracted from input (optional)."
    )
    objection_type: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Objection type if applicable: price, timing, authority, need (optional).",
    )
    sales_stage: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Sales stage if funnel-related: awareness, consideration, decision (optional).",
    )
    presentation_format: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Presentation format if pitch deck: investor, client, internal (optional).",
    )

    # Memory & Context
    history: Annotated[List[Dict[str, str]], operator.add] = Field(default_factory=list)

    # Processing Fields
    task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None,
        description="Type of task to perform. If not provided, will be inferred from input.",
    )
    inferred_task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None, description="Task type inferred from input if not explicitly provided."
    )
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = Field(
        None, description="List of multiple task types when user requests multiple outputs (e.g., ['sales_script', 'pitch_deck'])."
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
        if isinstance(v, TaskType):
            return v
        if isinstance(v, str):
            v = v.lower().strip()
            try:
                return TaskType(v)
            except ValueError:
                raise ValueError(
                    f"Invalid task_type '{v}'. Must be one of: sales_script, pitch_deck, sales_framework."
                )
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )


class SalesStrategistInput(BaseModel):
    """
    Input model for Sales Strategist agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        description="Natural language input describing the sales task. "
        "Examples: 'I need a sales script for my SaaS product targeting small businesses', "
        "'Create objection handling for price objections in B2B sales'.",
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
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )
