"""
Email Marketer Agent - State Schemas

Pydantic models for Email Marketer agent state management,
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
    """Valid task types for Email Marketer."""

    EMAIL_SEQUENCE = "email_sequence"
    NEWSLETTER = "newsletter"
    SUBJECT_LINES = "subject_lines"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class EmailMarketerState(BaseModel):
    """
    Main state schema for Email Marketer LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        description="Natural language input: email marketing request with topic, audience, brand tone, etc. Required field.",
    )

    # Extracted Fields (with reducers for persistence)
    topic: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Topic or subject for emails extracted from input. Required after extraction.",
    )
    audience: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Target audience extracted from input. Required after extraction.",
    )
    brand_tone: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Brand tone/style extracted from input: professional, casual, friendly, etc. (optional, defaults to professional).",
    )
    email_type: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Type of email extracted from input: welcome, promotional, transactional, etc. (optional).",
    )
    goal: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Email goal/purpose extracted from input (optional).",
    )
    campaign_name: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Campaign name extracted from input (optional).",
    )
    call_to_action: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Desired call-to-action extracted from input (optional).",
    )
    num_variations: Annotated[Optional[int], merge_not_none] = Field(
        default=3,
        description="Number of variations to generate (extracted from user input, e.g., '2 email sequence' → 2, default: 3).",
    )
    emails_per_sequence: Annotated[Optional[int], merge_not_none] = Field(
        default=5,
        description="Number of emails per sequence (extracted from user input, e.g., '3 emails in this sequence' → 3, default: 5). Range: 3-10.",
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
    task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None,
        description="Type of task to perform: email_sequence, newsletter, or subject_lines. "
        "If not provided, will be inferred from input.",
    )
    inferred_task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None, description="Task type inferred from input if not explicitly provided."
    )
    multiple_task_types: Annotated[Optional[List[str]], merge_not_none] = Field(
        None, description="List of multiple task types when user requests multiple outputs (e.g., ['email_sequence', 'newsletter', 'subject_lines'])."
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
        None, description="Final formatted output content with requested number of variations (markdown format)."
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
                    f"Invalid task_type '{v}'. Must be one of: email_sequence, newsletter, subject_lines."
                )
        return v

    class Config:
        """Pydantic configuration."""

        use_enum_values = True
        validate_assignment = True
        extra = "ignore"


class EmailMarketerInput(BaseModel):
    """
    Input model for Email Marketer agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        description="Natural language input: email marketing request. "
        "Examples: 'Create an email sequence for onboarding new customers' or "
        "'Create a newsletter about our monthly updates' or "
        "'Create subject lines for our product launch campaign'.",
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
