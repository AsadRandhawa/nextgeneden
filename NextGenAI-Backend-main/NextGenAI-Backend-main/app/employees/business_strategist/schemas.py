from typing import Optional, List, Any, Annotated, Dict
import operator
from pydantic import BaseModel, Field, field_validator, ConfigDict
from enum import Enum


def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old


class TaskType(str, Enum):
    """Valid task types for Business Strategist."""

    STRATEGIC_PLAN = "strategic_plan"
    MARKET_ANALYSIS = "market_analysis"
    ACTION_ROADMAP = "action_roadmap"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class BusinessStrategistState(BaseModel):
    """
    Main state schema for Business Strategist LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        max_length=4000,
        description="Natural language input: business strategy request. Required field.",
    )

    # Extracted Fields (with reducers for persistence)
    business_type: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description=(
            "Business type parsed from input (for example: SaaS startup, retail store, consulting firm). "
            "Required after extraction."
        ),
    )
    goal: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description=(
            "Business goal(s) parsed from input (for example: expand to new markets, increase revenue by 50%). "
            "Required after extraction."
        ),
    )
    budget: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Budget constraint extracted from input (optional)."
    )
    geography: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Geographic constraint extracted from input (optional)."
    )
    timeline: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Timeline constraint extracted from input (optional)."
    )
    current_situation: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Current business situation extracted from input (optional)."
    )
    target_market: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Target market extracted from input (optional)."
    )
    industry_context: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Industry context extracted from input (optional)."
    )

    # Context & History
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    history: Annotated[List[Dict[str, str]], operator.add] = Field(
        default_factory=list, description="Conversation history."
    )
    
    # Brain AI Context (shared across all agents)
    business_name: Optional[str] = Field(
        None, description="Business name extracted from chat (shared memory)."
    )
    business_context: Optional[Dict[str, Optional[str]]] = Field(
        None, description="Business context extracted from chat (shared memory)."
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
        description="Type of task to perform: strategic_plan, market_analysis, or action_roadmap. "
        "If not provided, will be inferred from input.",
    )
    inferred_task_type: Optional[TaskType] = Field(
        None, description="Task type inferred from input if not explicitly provided."
    )
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = Field(
        None, description="List of multiple task types when user requests multiple outputs (e.g., ['strategic_plan', 'market_analysis'])."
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
                    f"Invalid task_type '{v}'. Must be one of: strategic_plan, market_analysis, action_roadmap."
                )
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )


class BusinessStrategistInput(BaseModel):
    """
    Input model for Business Strategist agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        max_length=4000,
        description="Natural language input: business strategy request. "
        "Examples: 'Create a strategic plan for my SaaS startup to expand to Australia' or "
        "'I need a SWOT analysis for my retail business' or "
        "'Create an action roadmap for launching a new product line'.",
    )
    user_id: str = Field(default="default", description="User ID.")
    session_id: str = Field(default="default", description="Global session ID.")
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

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )

