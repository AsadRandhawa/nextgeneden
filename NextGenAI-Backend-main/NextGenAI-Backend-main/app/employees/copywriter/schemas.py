"""
Copywriter Agent - State Schemas

Pydantic models for Copywriter agent state management,
input validation, and output formatting.
"""

from typing import Optional, List, Any, Annotated, Dict
import operator
from pydantic import BaseModel, Field, field_validator, ConfigDict
from enum import Enum


def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old


class TaskType(str, Enum):
    """Valid task types for Copywriter."""

    ADS = "ads"
    PRODUCT_DESCRIPTION = "product_description"
    BLOG = "blog"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class CopywriterState(BaseModel):
    """
    Main state schema for Copywriter LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        description="Natural language input: copywriting request with topic, audience, tone, etc. Required field.",
    )

    # Extracted Fields (with reducers for persistence)
    topic: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Topic or subject extracted from input (product, service, theme). Required after extraction.",
    )
    keywords: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Keywords to include in the copy (optional)."
    )
    audience: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Target audience extracted from input (optional)."
    )
    tone: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Tone for the copy: professional, casual, friendly, etc. (optional, defaults to 'professional').",
    )
    platform: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Platform where copy will be used: Facebook, Google Ads, website, email, etc. (optional).",
    )
    word_count: Annotated[Optional[int], merge_not_none] = Field(
        None, description="Desired word count or length for the copy (optional)."
    )
    cta: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Call-to-action phrase to include (optional)."
    )

    # Context & History
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    history: Annotated[List[Dict[str, str]], operator.add] = Field(
        default_factory=list, description="Conversation history."
    )

    # Brain AI Context (shared across all agents)
    business_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Business name extracted from chat (shared memory)."
    )
    business_context: Annotated[Optional[Dict[str, Any]], merge_not_none] = Field(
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
        description="Type of task to perform: ads, product_description, or blog. "
        "If not provided, will be inferred from input.",
    )
    inferred_task_type: Optional[TaskType] = Field(
        None, description="Task type inferred from input if not explicitly provided."
    )
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = Field(
        None, description="List of multiple task types when user requests multiple outputs (e.g., ['ads', 'blog'])."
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
    request_id: Optional[str] = Field(
        None, description="Correlation ID for request tracing."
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
                    f"Invalid task_type '{v}'. Must be one of: ads, product_description, blog."
                )
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )


class CopywriterInput(BaseModel):
    """
    Input model for Copywriter agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        description="Natural language input: copywriting request. "
        "Examples: 'Write a Facebook ad for my coffee shop' or "
        "'Create product description for wireless headphones' or "
        "'Write a blog post about sustainable fashion'.",
    )
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    business_name: Optional[str] = None
    business_context: Optional[Dict[str, Any]] = None
    task_type: Optional[str] = None

    @field_validator("input")
    @classmethod
    def validate_input(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        if v:
            return v.strip()
        return ""
