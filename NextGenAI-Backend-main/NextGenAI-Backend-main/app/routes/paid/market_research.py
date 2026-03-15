from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models.user import User
from app.models.market_research_business import MarketResearchBusiness
from app.utils.security import get_current_user
from app.services.credit_service import CreditService
from app.schemas.paid.market_research import (
    MarketResearchBusinessCreate,
    MarketResearchBusinessUpdate,
    MarketResearchBusinessResponse,
    MarketResearchGenerateRequest,
    MarketResearchResponse
)
from app.services.paid.market_research_service import generate_market_research

router = APIRouter(
    prefix="/paid/market-research",
    tags=["Paid Tools - Market Research Report Generator"]
)


# ==========================================
# CRUD ENDPOINTS FOR BUSINESS PROFILES
# ==========================================

@router.post("/businesses", response_model=MarketResearchBusinessResponse)
def create_business_profile(
    request: MarketResearchBusinessCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new business profile for market research generation"""
    
    # Check if business name already exists for this user
    existing = db.query(MarketResearchBusiness).filter(
        MarketResearchBusiness.user_id == user.id,
        MarketResearchBusiness.business_name == request.business_name,
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Business profile '{request.business_name}' already exists"
        )
    
    # Create new business profile
    business = MarketResearchBusiness(
        user_id=user.id,
        business_name=request.business_name,
        industry=request.industry,
        research_type=request.research_type.value,
        target_market=request.target_market,
        business_description=request.business_description,
        key_competitors=request.key_competitors,
        specific_questions=request.specific_questions,
        time_frame=request.time_frame,
        geographic_focus=request.geographic_focus,
        budget_range=request.budget_range
    )
    
    db.add(business)
    db.commit()
    db.refresh(business)
    
    return business


@router.get("/businesses", response_model=List[MarketResearchBusinessResponse])
def list_business_profiles(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all business profiles for the current user"""
    
    businesses = db.query(MarketResearchBusiness).filter(
        MarketResearchBusiness.user_id == user.id,
    ).order_by(MarketResearchBusiness.created_at.desc()).all()
    
    return businesses


@router.get("/businesses/{business_id}", response_model=MarketResearchBusinessResponse)
def get_business_profile(
    business_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific business profile by ID"""
    
    business = db.query(MarketResearchBusiness).filter(
        MarketResearchBusiness.id == business_id,
        MarketResearchBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    return business


@router.put("/businesses/{business_id}", response_model=MarketResearchBusinessResponse)
def update_business_profile(
    business_id: str,
    request: MarketResearchBusinessUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a business profile"""
    
    business = db.query(MarketResearchBusiness).filter(
        MarketResearchBusiness.id == business_id,
        MarketResearchBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    # Update only provided fields
    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        # Convert enum to string for research_type
        if field == "research_type" and value is not None:
            value = value.value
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
    """Delete a business profile (soft delete)"""
    
    business = db.query(MarketResearchBusiness).filter(
        MarketResearchBusiness.id == business_id,
        MarketResearchBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    db.delete(business)
    db.commit()
    
    return {"message": "Business profile deleted successfully"}


# ==========================================
# GENERATION ENDPOINT (MODIFIED)
# ==========================================

@router.post("/generate", response_model=MarketResearchResponse)
def generate_market_research_tool(
    request: MarketResearchGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate market research report using saved business profile"""

    # Stage 1 — Fast pre-check before AI generation
    CreditService.check_credits(user, cost=3)

    # Fetch business profile
    business = db.query(MarketResearchBusiness).filter(
        MarketResearchBusiness.id == request.business_id,
        MarketResearchBusiness.user_id == user.id, 
    ).first()
    
    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business profile not found or does not belong to you"
        )
    
    try:
        # Convert business model to dict for service
        research_data = {
            "business_name": business.business_name,
            "industry": business.industry,
            "research_type": business.research_type,
            "target_market": business.target_market,
            "business_description": business.business_description,
            "key_competitors": business.key_competitors,
            "specific_questions": business.specific_questions,
            "time_frame": business.time_frame,
            "geographic_focus": business.geographic_focus,
            "budget_range": business.budget_range
        }
        
        # Generate research report
        result = generate_market_research(research_data)

        # Stage 2 — Atomic locked deduction after generation
        remaining = CreditService.deduct_credits(user.id, cost=3, db=db)
        
        return {
            "business_name": result["business_name"],
            "industry": result["industry"],
            "research_type": result["research_type"],
            "executive_summary": result["executive_summary"],
            "key_findings": result["key_findings"],
            "detailed_analysis": result["detailed_analysis"],
            "recommendations": result["recommendations"],
            "methodology_note": result["methodology_note"],
            "next_steps": result["next_steps"],
            "remaining": remaining
        }
        
    except ValueError as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate market research: {str(e)}"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"An unexpected error occurred: {str(e)}"
        )