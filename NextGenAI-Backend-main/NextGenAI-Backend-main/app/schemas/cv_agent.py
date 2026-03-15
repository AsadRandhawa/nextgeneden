from pydantic import BaseModel, ConfigDict
from typing import List, Optional, Union
from datetime import datetime
from uuid import UUID

class CandidateOut(BaseModel):
    id: int
    full_name: Optional[str]
    email: Optional[str]
    phone_number: Optional[str]
    ai_score: Optional[float]
    strengths: Optional[str]
    weaknesses: Optional[str]
    summary: Optional[str]
    recommendation: Optional[str]
    missing_requirements: Optional[str]
    breakdown_skills_experience_rating: Optional[int]
    breakdown_skills_experience_reason: Optional[str]
    breakdown_education_rating: Optional[int]
    breakdown_education_reason: Optional[str]
    created_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)

class DashboardOut(BaseModel):
    id: int
    title: str
    summary: Optional[str]
    total_candidates: Optional[int]
    avg_score: Optional[float]
    job_id: Optional[int]
    user_id: UUID
    created_at: Optional[datetime]
    remaining: Optional[Union[int, str]] = None

    model_config = ConfigDict(from_attributes=True)