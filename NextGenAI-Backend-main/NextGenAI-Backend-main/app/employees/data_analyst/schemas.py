"""
Data Analyst Agent - Pydantic Schemas.

Defines the state and input models for the Data Analyst Agent.
"""

import operator
from enum import Enum
from typing import List, Optional, Dict, Any, Annotated
from pydantic import BaseModel, Field, validator


def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old


class TaskType(str, Enum):
    """Supported task types for Data Analyst Agent."""
    ANALYSIS = "analysis"
    INSIGHT = "insight"
    RECOMMENDATION = "recommendation"


class Status(str, Enum):
    """Agent processing status."""
    PENDING = "pending"
    PROCESSING = "processing"
    CLARIFYING = "clarifying"
    COMPLETED = "completed"
    ERROR = "error"


class DataAnalystState(BaseModel):
    """Internal state for the Data Analyst Agent LangGraph workflow."""
    # Input fields
    input: str
    user_id: str = "default"
    business_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Business name from Brain AI."
    )
    business_context: Annotated[Optional[Dict[str, Any]], merge_not_none] = Field(
        None, description="Business context from Brain AI."
    )
    
    # Extracted fields (with reducers for persistence)
    topic: Annotated[Optional[str], merge_not_none] = None
    data_context: Annotated[Optional[str], merge_not_none] = None
    constraints: Annotated[Optional[str], merge_not_none] = None
    
    # Context & History
    session_id: str = Field(default="default", description="Global session ID.")
    history: Annotated[List[Dict[str, str]], operator.add] = Field(
        default_factory=list, description="Conversation history."
    )
    
    # Processing state
    task_type: Optional[TaskType] = None
    inferred_task_type: Optional[TaskType] = None
    use_structured_flow: Annotated[Optional[bool], merge_not_none] = False
    status: Status = Status.PENDING
    
    # Validation & Clarification
    validated: bool = False
    input_extracted: bool = False
    clarification_needed: bool = False
    missing_fields: List[str] = Field(default_factory=list)
    clarification_message: Optional[str] = None
    
    # Output
    output_content: Optional[str] = None
    error_message: Optional[str] = None
    request_id: Optional[str] = None

    class Config:
        """Pydantic configuration."""
        use_enum_values = True
        extra = "ignore"


class DataAnalystInput(BaseModel):
    """External input model for the Data Analyst Agent API."""
    input: str = Field(..., min_length=1, max_length=10000)
    user_id: str = "default"
    session_id: str = "default"
    business_name: Optional[str] = None
    business_context: Optional[Dict[str, Any]] = None
    task_type: Optional[str] = None

    @validator("input")
    def validate_input_not_empty(cls, v):
        """Ensure input is not just whitespace."""
        if not v.strip():
            raise ValueError("Input cannot be empty or whitespace")
        return v.strip()

    @validator("task_type")
    def validate_task_type(cls, v):
        """Validate task_type if provided."""
        if v is None:
            return v
        v_lower = v.lower().strip()
        if v_lower not in [t.value for t in TaskType]:
            raise ValueError(f"Invalid task_type. Must be one of: {[t.value for t in TaskType]}")
        return v_lower
