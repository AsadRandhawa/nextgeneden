from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from uuid import UUID

class SocialCalendarBusinessCreate(BaseModel):
    business_name: str = Field(..., min_length=1, max_length=200, example="My Fitness Brand")
    business_niche: str = Field(..., example="Fitness Coaching")
    goal: str = Field(..., example="Increase engagement and leads")
    tone: str = Field(..., example="Professional but friendly")
    platforms: List[str] = Field(..., example=["Instagram", "LinkedIn"])
    target_audience: Optional[str] = Field(None, example="Busy professionals aged 25-40")
    month: Optional[str] = Field(None, example="January 2026")
    business_website: Optional[str] = Field(None, example="https://myfitnessbrand.com")
    linkedin_url: Optional[str] = Field(None, example="https://linkedin.com/company/mybrand")
    instagram_url: Optional[str] = Field(None, example="https://instagram.com/mybrand")

class SocialCalendarBusinessUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=1, max_length=200)
    business_niche: Optional[str] = None
    goal: Optional[str] = None
    tone: Optional[str] = None
    platforms: Optional[List[str]] = None
    target_audience: Optional[str] = None
    month: Optional[str] = None
    business_website: Optional[str] = None
    linkedin_url: Optional[str] = None
    instagram_url: Optional[str] = None

class SocialCalendarBusinessResponse(BaseModel):
    id: UUID
    user_id: UUID
    business_name: str
    business_niche: str
    goal: str
    tone: str
    platforms: List[str]
    target_audience: Optional[str]
    month: Optional[str]
    business_website: Optional[str]
    linkedin_url: Optional[str]
    instagram_url: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class SocialCalendarGenerateRequest(BaseModel):
    business_id: str = Field(..., description="UUID of the business profile to use")

class SocialCalendarResponse(BaseModel):
    pdf_downloadable: str
    excel_downloadable: str
    remaining: Optional[int]
