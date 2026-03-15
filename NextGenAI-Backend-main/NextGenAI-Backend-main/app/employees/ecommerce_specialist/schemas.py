"""
eCommerce Specialist Agent - State Schemas

Pydantic models for eCommerce Specialist agent state management,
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
    """Valid task types for eCommerce Specialist."""

    LISTING = "listing"
    SEO_COPY = "seo_copy"
    RECOMMENDATIONS = "recommendations"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class EcommerceSpecialistState(BaseModel):
    """
    Main state schema for eCommerce Specialist LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        description="Natural language input: product information and eCommerce request. Required field.",
    )

    # Extracted Fields (with reducers for persistence)
    product_info: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description=(
            "Product information parsed from input: name, description, features, specs, price, category. "
            "Required after extraction."
        ),
    )
    platform: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description=(
            "ECommerce platform parsed from input (for example: Shopify, WooCommerce, Amazon, Etsy). "
            "If not provided, prompts must use generic wording such as 'your e-commerce listing'."
        ),
    )
    target_market: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Target market or audience extracted from input (optional)."
    )
    region: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Target region or geographic area extracted from input (optional)."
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
        description="Type of task to perform: listing, seo_copy, or recommendations. "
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
                    f"Invalid task_type '{v}'. Must be one of: listing, seo_copy, recommendations."
                )
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore",
    )


class EcommerceSpecialistInput(BaseModel):
    """
    Input model for eCommerce Specialist agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """

    input: str = Field(
        ...,
        description="Natural language input: product information and eCommerce request. "
        "Examples: 'Optimize my product listing for wireless headphones on Shopify' or "
        "'Write SEO copy for my product on Amazon' or 'Analyze performance for my store'.",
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
