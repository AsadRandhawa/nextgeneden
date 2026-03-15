from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models.user import User
from app.models.video_script_business import VideoScriptBusiness
from app.utils.security import get_current_user
from app.services.credit_service import CreditService
from app.schemas.paid.video_script import (
    VideoScriptBusinessCreate,
    VideoScriptBusinessUpdate,
    VideoScriptBusinessResponse,
    VideoScriptGenerateRequest,
    VideoScriptResponse
)
from app.services.paid.video_script_service import generate_video_script

router = APIRouter(
    prefix="/paid/video-script",
    tags=["Paid Tools - YouTube & TikTok Script Generator"]
)


# ==========================================
# CRUD ENDPOINTS FOR SCRIPT PROFILES
# ==========================================

@router.post("/profiles", response_model=VideoScriptBusinessResponse)
def create_script_profile(
    request: VideoScriptBusinessCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new video script profile"""
    
    # Check if profile name already exists for this user
    existing = db.query(VideoScriptBusiness).filter(
        VideoScriptBusiness.user_id == user.id,
        VideoScriptBusiness.profile_name == request.profile_name,
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Script profile '{request.profile_name}' already exists"
        )
    
    # Create new script profile
    profile = VideoScriptBusiness(
        user_id=user.id,
        profile_name=request.profile_name,
        video_type=request.video_type.value,
        topic=request.topic,
        video_style=request.video_style.value,
        target_audience=request.target_audience,
        video_length=request.video_length,
        key_points=request.key_points,
        tone=request.tone,
        call_to_action=request.call_to_action,
        brand_name=request.brand_name,
        additional_notes=request.additional_notes
    )
    
    db.add(profile)
    db.commit()
    db.refresh(profile)
    
    return profile


@router.get("/profiles", response_model=List[VideoScriptBusinessResponse])
def list_script_profiles(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all video script profiles for the current user"""
    
    profiles = db.query(VideoScriptBusiness).filter(
        VideoScriptBusiness.user_id == user.id,
    ).order_by(VideoScriptBusiness.created_at.desc()).all()
    
    return profiles


@router.get("/profiles/{profile_id}", response_model=VideoScriptBusinessResponse)
def get_script_profile(
    profile_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific video script profile by ID"""
    
    profile = db.query(VideoScriptBusiness).filter(
        VideoScriptBusiness.id == profile_id,
        VideoScriptBusiness.user_id == user.id,
    ).first()
    
    if not profile:
        raise HTTPException(status_code=404, detail="Script profile not found")
    
    return profile


@router.put("/profiles/{profile_id}", response_model=VideoScriptBusinessResponse)
def update_script_profile(
    profile_id: str,
    request: VideoScriptBusinessUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a video script profile"""
    
    profile = db.query(VideoScriptBusiness).filter(
        VideoScriptBusiness.id == profile_id,
        VideoScriptBusiness.user_id == user.id,
    ).first()
    
    if not profile:
        raise HTTPException(status_code=404, detail="Script profile not found")
    
    # Update only provided fields
    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        # Convert enum to string for video_type and video_style
        if field in ["video_type", "video_style"] and value is not None:
            value = value.value
        setattr(profile, field, value)
    
    db.commit()
    db.refresh(profile)
    
    return profile


@router.delete("/profiles/{profile_id}")
def delete_script_profile(
    profile_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a video script profile"""
    
    profile = db.query(VideoScriptBusiness).filter(
        VideoScriptBusiness.id == profile_id,
        VideoScriptBusiness.user_id == user.id,
    ).first()
    
    if not profile:
        raise HTTPException(status_code=404, detail="Script profile not found")
    
    db.delete(profile)
    db.commit()
    
    return {"message": "Script profile deleted successfully"}


# ==========================================
# GENERATION ENDPOINT
# ==========================================

@router.post("/generate", response_model=VideoScriptResponse)
def generate_video_script_tool(
    request: VideoScriptGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate professional video scripts for YouTube and TikTok using a saved profile"""

    # Stage 1 — Fast pre-check before AI generation
    CreditService.check_credits(user, cost=3)

    # Fetch script profile
    profile = db.query(VideoScriptBusiness).filter(
        VideoScriptBusiness.id == request.business_id,
        VideoScriptBusiness.user_id == user.id,
    ).first()
    
    if not profile:
        raise HTTPException(
            status_code=404,
            detail="Script profile not found or does not belong to you"
        )
    
    try:
        # Convert profile model to dict for service
        script_data = {
            "profile_name": profile.profile_name,
            "video_type": profile.video_type,
            "topic": profile.topic,
            "video_style": profile.video_style,
            "target_audience": profile.target_audience,
            "video_length": profile.video_length,
            "key_points": profile.key_points,
            "tone": profile.tone,
            "call_to_action": profile.call_to_action,
            "brand_name": profile.brand_name,
            "additional_notes": profile.additional_notes
        }
        
        # Generate video script
        result = generate_video_script(script_data)

        # Stage 2 — Atomic locked deduction after generation
        remaining = CreditService.deduct_credits(user.id, cost=3, db=db)
        
        return {
            "profile_name": result["profile_name"],
            "video_type": result["video_type"],
            "topic": result["topic"],
            "hook": result["hook"],
            "script": result["script"],
            "visual_suggestions": result["visual_suggestions"],
            "music_mood": result["music_mood"],
            "hashtags": result["hashtags"],
            "posting_tips": result["posting_tips"],
            "estimated_duration": result["estimated_duration"],
            "remaining": remaining
        }
        
    except ValueError as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate video script: {str(e)}"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"An unexpected error occurred: {str(e)}"
        )