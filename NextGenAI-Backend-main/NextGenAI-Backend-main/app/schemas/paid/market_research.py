from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum
from datetime import datetime
from uuid import UUID

# ==============================
# RESEARCH TYPE ENUM
# ==============================
class ResearchType(str, Enum):
    competitor_analysis = "Competitor Analysis"
    swot_analysis = "SWOT Analysis"
    audience_persona = "Audience Persona"
    market_trends = "Market Trends"
    full_report = "Full Market Research Report"

class MarketResearchBusinessCreate(BaseModel):
    business_name: str = Field(..., min_length=1, max_length=200, example="TechStart AI Solutions")
    industry: str = Field(..., example="Artificial Intelligence SaaS")
    research_type: ResearchType = Field(..., example="Competitor Analysis")
    target_market: str = Field(..., example="Small to medium-sized businesses in North America")
    business_description: Optional[str] = Field(
        None,
        max_length=1000,
        example="AI-powered customer service automation platform"
    )
    key_competitors: Optional[List[str]] = Field(
        None,
        max_items=10,
        example=["Intercom", "Zendesk", "Freshdesk"]
    )
    specific_questions: Optional[str] = Field(
        None,
        max_length=500,
        example="What pricing strategies are competitors using?"
    )
    time_frame: Optional[str] = Field(None, example="Q1 2026")
    geographic_focus: Optional[str] = Field(None, example="North America, Western Europe")
    budget_range: Optional[str] = Field(None, example="$50K - $500K annual revenue")

class MarketResearchBusinessUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=1, max_length=200)
    industry: Optional[str] = None
    research_type: Optional[ResearchType] = None
    target_market: Optional[str] = None
    business_description: Optional[str] = Field(None, max_length=1000)
    key_competitors: Optional[List[str]] = Field(None, max_items=10)
    specific_questions: Optional[str] = Field(None, max_length=500)
    time_frame: Optional[str] = None
    geographic_focus: Optional[str] = None
    budget_range: Optional[str] = None

class MarketResearchBusinessResponse(BaseModel):
    id: UUID
    user_id: UUID
    business_name: str
    industry: str
    research_type: str
    target_market: str
    business_description: Optional[str]
    key_competitors: Optional[List[str]]
    specific_questions: Optional[str]
    time_frame: Optional[str]
    geographic_focus: Optional[str]
    budget_range: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class MarketResearchGenerateRequest(BaseModel):
    business_id: str = Field(..., description="UUID of the business profile to use")

# ==============================
# REQUEST SCHEMA (Frontend → API)
# ==============================
class MarketResearchRequest(BaseModel):
    business_name: str = Field(..., example="TechStart AI Solutions")
    industry: str = Field(..., example="Artificial Intelligence SaaS")
    research_type: ResearchType = Field(..., example="Competitor Analysis")
    target_market: str = Field(
        ...,
        example="Small to medium-sized businesses in North America"
    )
    
    # Optional fields
    business_description: Optional[str] = Field(
        None,
        max_length=1000,
        example="AI-powered customer service automation platform"
    )
    key_competitors: Optional[List[str]] = Field(
        None,
        max_items=10,
        example=["Intercom", "Zendesk", "Freshdesk"]
    )
    specific_questions: Optional[str] = Field(
        None,
        max_length=500,
        example="What pricing strategies are competitors using? What are market gaps?"
    )
    time_frame: Optional[str] = Field(
        None,
        example="Q1 2026"
    )
    geographic_focus: Optional[str] = Field(
        None,
        example="North America, Western Europe"
    )
    budget_range: Optional[str] = Field(
        None,
        example="$50K - $500K annual revenue"
    )

# ==============================
# RESPONSE STRUCTURE (API → Frontend)
# ==============================
class MarketResearchResponse(BaseModel):
    business_name: str
    industry: str
    research_type: str
    executive_summary: str           # High-level overview (100-150 words)
    key_findings: List[str]          # 5-8 bullet points
    detailed_analysis: str           # Comprehensive analysis (500-800 words)
    recommendations: List[str]       # 3-5 actionable recommendations
    methodology_note: str            # Brief note on research approach
    next_steps: List[str]            # 3-4 suggested next actions
    remaining: Optional[int]         # Remaining credits (None if unlimited)