"""
Recruiter Agent - State Schemas

Pydantic models for Recruiter agent state management,
input validation, and output formatting.
"""

import os
import logging
from typing import Optional, List, Any, Annotated, Dict
import operator
from pydantic import BaseModel, Field, field_validator, ConfigDict
from enum import Enum

logger = logging.getLogger(__name__)


def merge_not_none(old: Any, new: Any) -> Any:
    """Reducer that only updates if the new value is not None."""
    return new if new is not None else old

# Constants for validation
MIN_INPUT_LENGTH = 0  # Allow empty - will be handled with clarification message
MAX_INPUT_LENGTH = int(os.getenv("RECRUITER_MAX_INPUT_LENGTH", "10000"))


class TaskType(str, Enum):
    """Valid task types for Recruiter."""

    JOB_POSTING = "job_posting"
    SCREENING_CRITERIA = "screening_criteria"
    INTERVIEW_QUESTIONS = "interview_questions"


class Status(str, Enum):
    """Agent processing status."""

    PENDING = "pending"
    CLARIFYING = "clarifying"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class RecruiterState(BaseModel):
    """
    Main state schema for Recruiter LangGraph workflow.

    This state is passed between nodes and contains all input,
    processing, and output information.
    """

    # Input Fields (single natural language input)
    input: str = Field(
        ...,
        min_length=0,  # Allow empty - will be handled with clarification message
        max_length=MAX_INPUT_LENGTH,
        description="Natural language input: recruitment request with job title, role description, etc. Required field.",
    )

    # Extracted Fields (with reducers for persistence)
    job_title: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Job title or position name extracted from input. Required after extraction.",
    )
    role_description: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Description of the role, responsibilities, and requirements extracted from input. Required after extraction.",
    )
    company_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Company name extracted from input (optional)."
    )
    location: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Work location extracted from input: remote, hybrid, onsite, or city (optional).",
    )
    experience_level: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Experience level extracted from input: junior, mid-level, senior, executive (optional).",
    )
    employment_type: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Employment type extracted from input: full-time, part-time, contract, intern (optional).",
    )
    salary_range: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Salary or compensation range extracted from input (optional)."
    )
    department: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Department or team extracted from input (optional)."
    )
    industry: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Industry sector extracted from input (optional)."
    )
    skills: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Key skills required extracted from input (optional)."
    )
    qualifications: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Education, certifications, or licenses extracted from input (optional).",
    )
    interview_focus: Annotated[Optional[str], merge_not_none] = Field(
        None,
        description="Interview focus extracted from input: behavioral, technical, culture, etc. (optional, for interview_questions task).",
    )

    # Context & History
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    history: Annotated[List[Dict[str, str]], operator.add] = Field(
        default_factory=list, description="Conversation history."
    )

    # Brain AI Context (shared across all agents)
    business_name: Annotated[Optional[str], merge_not_none] = Field(
        None, description="Business name from Brain AI."
    )
    business_context: Annotated[Optional[Dict[str, Any]], merge_not_none] = Field(
        None, description="Business context from Brain AI."
    )

    # Processing Fields
    task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
        None,
        description="Type of task to perform: job_posting, screening_criteria, or interview_questions. "
        "If not provided, will be inferred from input.",
    )
    inferred_task_type: Annotated[Optional[TaskType], merge_not_none] = Field(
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

    @staticmethod
    def _validate_input_length(v: str) -> str:
        """
        Shared input validation logic.
        
        Args:
            v: Input string to validate.
            
        Returns:
            Stripped input string.
            
        Raises:
            ValueError: If input is too long.
        """
        if not v:
            # Allow empty content - will be handled with clarification message
            return ""
        v_stripped = v.strip()
        if len(v_stripped) > MAX_INPUT_LENGTH:
            raise ValueError(f"Input too long (max {MAX_INPUT_LENGTH} characters).")
        return v_stripped

    @field_validator("input")
    @classmethod
    def validate_input_not_empty(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        return cls._validate_input_length(v)

    @field_validator("task_type", mode="before")
    @classmethod
    def validate_task_type(cls, v) -> Optional[TaskType]:
        """Validate task_type is one of the allowed values."""
        if v is None:
            return None
        if isinstance(v, TaskType):  # Handle enum objects directly
            return v
        if isinstance(v, str):
            v = v.lower().strip()
            # Silently ignore invalid task types (e.g., 'ads' from Copywriter agent)
            # Return None instead of raising error to allow graceful handling
            try:
                return TaskType(v)
            except ValueError:
                # Log warning but don't raise - allow None to be set
                logger.warning(f"Invalid task_type '{v}' detected, ignoring. Valid types: job_posting, screening_criteria, interview_questions.")
                return None
        return v
    
    @field_validator("inferred_task_type", mode="before")
    @classmethod
    def validate_inferred_task_type(cls, v) -> Optional[TaskType]:
        """Validate inferred_task_type is one of the allowed values."""
        if v is None:
            return None
        if isinstance(v, TaskType):  # Handle enum objects directly
            return v
        if isinstance(v, str):
            v = v.lower().strip()
            # Silently ignore invalid task types
            try:
                return TaskType(v)
            except ValueError:
                # Log warning but don't raise - allow None to be set
                logger.warning(f"Invalid inferred_task_type '{v}' detected, ignoring. Valid types: job_posting, screening_criteria, interview_questions.")
                return None
        return v

    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore"
    )


class RecruiterInput(BaseModel):
    """
    Input model for Recruiter agent.

    Used for validating user inputs before creating state.
    Accepts single natural language input (like chat).
    """
    
    model_config = ConfigDict(
        use_enum_values=True,
        validate_assignment=True,
        extra="ignore"  # Ignore extra fields from frontend (e.g., agent_id, conversation_id)
    )

    input: str = Field(
        ...,
        min_length=0,  # Allow empty - will be handled with clarification message
        max_length=MAX_INPUT_LENGTH,
        description="Natural language input: recruitment request. "
        "Examples: 'Create a job posting for Senior Python Developer' or "
        "'Create screening criteria for Data Scientist role' or "
        "'Create interview questions for Marketing Manager position'.",
    )
    session_id: str = Field(default="default", description="Global session ID.")
    user_id: str = Field(default="default", description="User ID.")
    business_name: Optional[str] = Field(None, description="Business name from Brain AI.")
    business_context: Optional[Dict[str, Any]] = Field(None, description="Business context from Brain AI.")

    @field_validator("input")
    @classmethod
    def validate_input(cls, v: str) -> str:
        """Normalize input - validation happens in agent node."""
        return RecruiterState._validate_input_length(v)

