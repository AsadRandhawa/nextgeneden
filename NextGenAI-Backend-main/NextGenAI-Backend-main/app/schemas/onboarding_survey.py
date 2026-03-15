from pydantic import BaseModel
from typing import List, Optional
from uuid import UUID

class OnboardingSurveyCreate(BaseModel):
    based_in: Optional[str] = None
    description: Optional[str] = None
    work_type: Optional[str] = None
    main_goal: Optional[List[str]] = None
    ai_comfort: Optional[str] = None
    ai_response_preference: Optional[str] = None

class OnboardingSurveyResponse(BaseModel):
    id: UUID
    user_id: UUID
    based_in: Optional[str]
    description: Optional[str]
    work_type: Optional[str]
    main_goal: Optional[List[str]]
    ai_comfort: Optional[str]
    ai_response_preference: Optional[str]

    class Config:
        from_attributes = True
