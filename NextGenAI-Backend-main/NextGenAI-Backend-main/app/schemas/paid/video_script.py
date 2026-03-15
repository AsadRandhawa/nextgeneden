from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum
from datetime import datetime
from uuid import UUID

# ==============================
# VIDEO TYPE ENUM
# ==============================
class VideoType(str, Enum):
    short_form = "Short-Form (TikTok, YouTube Shorts, Instagram Reels)"
    long_form = "Long-Form (YouTube Video)"
    hook_only = "Hook Generator Only"

# ==============================
# VIDEO STYLE ENUM
# ==============================
class VideoStyle(str, Enum):
    educational = "Educational"
    entertaining = "Entertaining"
    promotional = "Promotional"
    storytelling = "Storytelling"
    tutorial = "Tutorial"
    review = "Review"
    vlog = "Vlog"

# ==============================
# CREATE BUSINESS PROFILE SCHEMA
# ==============================
class VideoScriptBusinessCreate(BaseModel):
    profile_name: str = Field(..., min_length=1, max_length=200, example="AI Tools Educational Series")
    video_type: VideoType = Field(..., example="Short-Form (TikTok, YouTube Shorts, Instagram Reels)")
    topic: str = Field(..., max_length=200, example="5 AI Tools That Will Change Your Life")
    video_style: VideoStyle = Field(..., example="Educational")
    target_audience: str = Field(
        ...,
        max_length=300,
        example="Tech-savvy professionals aged 25-40"
    )
    
    # Optional fields
    video_length: Optional[str] = Field(
        None,
        example="60 seconds"
    )
    key_points: Optional[List[str]] = Field(
        None,
        max_items=10,
        example=[
            "ChatGPT for content",
            "Midjourney for design",
            "Notion AI for organization"
        ]
    )
    tone: Optional[str] = Field(
        None,
        example="Energetic and friendly"
    )
    call_to_action: Optional[str] = Field(
        None,
        max_length=200,
        example="Subscribe for more AI tips!"
    )
    brand_name: Optional[str] = Field(
        None,
        example="Tech Insider Daily"
    )
    additional_notes: Optional[str] = Field(
        None,
        max_length=500,
        example="Include timestamps, mention AI safety briefly"
    )

# ==============================
# UPDATE BUSINESS PROFILE SCHEMA
# ==============================
class VideoScriptBusinessUpdate(BaseModel):
    profile_name: Optional[str] = Field(None, min_length=1, max_length=200)
    video_type: Optional[VideoType] = None
    topic: Optional[str] = Field(None, max_length=200)
    video_style: Optional[VideoStyle] = None
    target_audience: Optional[str] = Field(None, max_length=300)
    video_length: Optional[str] = None
    key_points: Optional[List[str]] = Field(None, max_items=10)
    tone: Optional[str] = None
    call_to_action: Optional[str] = Field(None, max_length=200)
    brand_name: Optional[str] = None
    additional_notes: Optional[str] = Field(None, max_length=500)

# ==============================
# BUSINESS PROFILE RESPONSE SCHEMA
# ==============================
class VideoScriptBusinessResponse(BaseModel):
    id: UUID
    user_id: UUID
    profile_name: str
    video_type: str
    topic: str
    video_style: str
    target_audience: str
    video_length: Optional[str]
    key_points: Optional[List[str]]
    tone: Optional[str]
    call_to_action: Optional[str]
    brand_name: Optional[str]
    additional_notes: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# ==============================
# GENERATION REQUEST SCHEMA
# ==============================
class VideoScriptGenerateRequest(BaseModel):
    business_id: str = Field(..., description="UUID of the video script profile to use")

# ==============================
# RESPONSE STRUCTURE (API → Frontend)
# ==============================
class VideoScriptResponse(BaseModel):
    profile_name: str
    video_type: str
    topic: str
    hook: str                       # Attention-grabbing opening (3-5 seconds)
    script: str                     # Complete video script with timing/structure
    visual_suggestions: List[str]   # 3-5 visual/B-roll suggestions
    music_mood: str                 # Suggested background music mood
    hashtags: List[str]             # 5-10 relevant hashtags
    posting_tips: List[str]         # 2-3 platform-specific posting tips
    estimated_duration: str         # Estimated video length
    remaining: Optional[int]        # Remaining credits (None if unlimited)