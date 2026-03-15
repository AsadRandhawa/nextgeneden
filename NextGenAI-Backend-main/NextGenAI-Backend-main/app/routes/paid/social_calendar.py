from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
import logging

from app.database import get_db
from app.models.user import User
from app.models.social_calendar_business import SocialCalendarBusiness
from app.utils.security import get_current_user
from app.services.credit_service import CreditService
from app.schemas.paid.social_calendar import (
    SocialCalendarBusinessCreate,
    SocialCalendarBusinessUpdate,
    SocialCalendarBusinessResponse,
    SocialCalendarGenerateRequest,
    SocialCalendarResponse
)
from app.services.paid.social_calendar_service import generate_social_calendar

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/paid/social-calendar",
    tags=["Paid Tools - Social Media Calendar"]
)


# ==========================================
# CRUD ENDPOINTS FOR BUSINESS PROFILES
# ==========================================

@router.post("/businesses", response_model=SocialCalendarBusinessResponse)
def create_business_profile(
    request: SocialCalendarBusinessCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create a new business profile for social calendar generation
    """
    # Check if business name already exists for this user
    existing = db.query(SocialCalendarBusiness).filter(
        SocialCalendarBusiness.user_id == user.id,
        SocialCalendarBusiness.business_name == request.business_name,
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Business profile '{request.business_name}' already exists"
        )
    
    # Create new business profile
    business = SocialCalendarBusiness(
        user_id=user.id,
        business_name=request.business_name,
        business_niche=request.business_niche,
        goal=request.goal,
        tone=request.tone,
        platforms=request.platforms,
        target_audience=request.target_audience,
        month=request.month,
        business_website=request.business_website,
        linkedin_url=request.linkedin_url,
        instagram_url=request.instagram_url
    )
    
    db.add(business)
    db.commit()
    db.refresh(business)
    
    return business


@router.get("/businesses", response_model=List[SocialCalendarBusinessResponse])
def list_business_profiles(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get all business profiles for the current user
    """
    businesses = db.query(SocialCalendarBusiness).filter(
        SocialCalendarBusiness.user_id == user.id,
    ).order_by(SocialCalendarBusiness.created_at.desc()).all()
    
    return businesses


@router.get("/businesses/{business_id}", response_model=SocialCalendarBusinessResponse)
def get_business_profile(
    business_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get a specific business profile by ID
    """
    business = db.query(SocialCalendarBusiness).filter(
        SocialCalendarBusiness.id == business_id,
        SocialCalendarBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    return business


@router.put("/businesses/{business_id}", response_model=SocialCalendarBusinessResponse)
def update_business_profile(
    business_id: str,
    request: SocialCalendarBusinessUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update a business profile
    """
    business = db.query(SocialCalendarBusiness).filter(
        SocialCalendarBusiness.id == business_id,
        SocialCalendarBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    # Update only provided fields
    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(business, field, value)
    
    db.commit()
    db.refresh(business)
    
    return business


@router.delete("/businesses/{business_id}")
def delete_business_profile(
    business_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Delete a business profile (soft delete)
    """
    business = db.query(SocialCalendarBusiness).filter(
        SocialCalendarBusiness.id == business_id,
        SocialCalendarBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    
    db.delete(business)
    db.commit()
    
    return {"message": "Business profile deleted successfully"}


# ==========================================
# GENERATION ENDPOINT (MODIFIED)
# ==========================================

@router.post("/generate", response_model=SocialCalendarResponse)
def generate_social_calendar_tool(
    request: SocialCalendarGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logger.info("Social calendar generation started")
    logger.info(f"Request business_id: {request.business_id}")
    logger.info(f"User ID: {user.id}")

    # Stage 1 — Fast pre-check before AI generation
    CreditService.check_credits(user, cost=3)

    # Fetch business
    logger.info("Fetching business profile from DB")
    business = db.query(SocialCalendarBusiness).filter(
        SocialCalendarBusiness.id == request.business_id,
        SocialCalendarBusiness.user_id == user.id,
    ).first()

    if not business:
        logger.error("Business profile not found")
        raise HTTPException(status_code=404, detail="Business not found")

    logger.info(f"Business found: {business.id}")

    try:
        # Build data dict
        business_data = {
            "business_niche": business.business_niche,
            "goal": business.goal,
            "tone": business.tone,
            "platforms": business.platforms,
            "target_audience": business.target_audience,
            "month": business.month,
            "business_website": business.business_website,
            "linkedin_url": business.linkedin_url,
            "instagram_url": business.instagram_url
        }

        logger.info(f"Business data prepared: {business_data.keys()}")

        # Call service
        logger.info("Calling generate_social_calendar service")
        result = generate_social_calendar(business_data)
        logger.info("Calendar generated successfully")

        # Stage 2 — Atomic locked deduction after generation
        remaining = CreditService.deduct_credits(user.id, cost=3, db=db)
        logger.info(f"Credits deducted. Remaining: {remaining}")

        return {
            "pdf_downloadable": result["pdf_base64"],
            "excel_downloadable": result["excel_base64"],
            "remaining": remaining
        }

    except Exception as e:
        logger.exception("🔥 Calendar generation failed")
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate calendar: {str(e)}"
        )