from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models.user import User
from app.models.real_estate_listing_business import RealEstateListing
from app.utils.security import get_current_user
from app.services.credit_service import CreditService
from app.schemas.paid.real_estate_listing import (
    RealEstateListingCreate,
    RealEstateListingUpdate,
    RealEstateListingResponse,
    RealEstateListingGenerateRequest,
    RealEstateListingGenerationResponse
)
from app.services.paid.real_estate_listing_service import generate_real_estate_listing

router = APIRouter(
    prefix="/paid/real-estate-listing",
    tags=["Paid Tools - Real Estate Listing Writer"]
)


# ==========================================
# CRUD ENDPOINTS FOR LISTING PROFILES
# ==========================================

@router.post("/listings", response_model=RealEstateListingResponse)
def create_listing_profile(
    request: RealEstateListingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new real estate listing profile"""
    
    # Check if profile name already exists for this user
    existing = db.query(RealEstateListing).filter(
        RealEstateListing.user_id == user.id,
        RealEstateListing.profile_name == request.profile_name,
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Listing profile '{request.profile_name}' already exists"
        )
    
    # Create new listing profile
    listing = RealEstateListing(
        user_id=user.id,
        profile_name=request.profile_name,
        property_type=request.property_type,
        address=request.address,
        bedrooms=request.bedrooms,
        bathrooms=request.bathrooms,
        square_feet=request.square_feet,
        price=request.price,
        key_features=request.key_features,
        tone=request.tone.value,
        lot_size=request.lot_size,
        year_built=request.year_built,
        parking=request.parking,
        neighborhood_highlights=request.neighborhood_highlights,
        special_features=request.special_features
    )
    
    db.add(listing)
    db.commit()
    db.refresh(listing)
    
    return listing


@router.get("/listings", response_model=List[RealEstateListingResponse])
def list_listing_profiles(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all real estate listing profiles for the current user"""
    
    listings = db.query(RealEstateListing).filter(
        RealEstateListing.user_id == user.id,
    ).order_by(RealEstateListing.created_at.desc()).all()
    
    return listings


@router.get("/listings/{listing_id}", response_model=RealEstateListingResponse)
def get_listing_profile(
    listing_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific real estate listing profile by ID"""
    
    listing = db.query(RealEstateListing).filter(
        RealEstateListing.id == listing_id,
        RealEstateListing.user_id == user.id,
    ).first()
    
    if not listing:
        raise HTTPException(status_code=404, detail="Listing profile not found")
    
    return listing


@router.put("/listings/{listing_id}", response_model=RealEstateListingResponse)
def update_listing_profile(
    listing_id: str,
    request: RealEstateListingUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a real estate listing profile"""
    
    listing = db.query(RealEstateListing).filter(
        RealEstateListing.id == listing_id,
        RealEstateListing.user_id == user.id,
    ).first()
    
    if not listing:
        raise HTTPException(status_code=404, detail="Listing profile not found")
    
    # Update only provided fields
    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        # Convert enum to string for tone
        if field == "tone" and value is not None:
            value = value.value
        setattr(listing, field, value)
    
    db.commit()
    db.refresh(listing)
    
    return listing


@router.delete("/listings/{listing_id}")
def delete_listing_profile(
    listing_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a real estate listing profile"""
    
    listing = db.query(RealEstateListing).filter(
        RealEstateListing.id == listing_id,
        RealEstateListing.user_id == user.id,
    ).first()
    
    if not listing:
        raise HTTPException(status_code=404, detail="Listing profile not found")
    
    db.delete(listing)
    db.commit()
    
    return {"message": "Listing profile deleted successfully"}


# ==========================================
# GENERATION ENDPOINT
# ==========================================

@router.post("/generate", response_model=RealEstateListingGenerationResponse)
def generate_real_estate_listing_tool(
    request: RealEstateListingGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generate professional real estate listing copy using a saved listing profile
    
    **Premium Feature** - Requires premium subscription
    
    **Cost:** 3 credits per generation
    
    **Features:**
    - Attention-grabbing headline (10-15 words)
    - Short description (50-100 words) for previews
    - Full listing (200-350 words) for MLS/websites
    - 3-5 key selling points as bullet points
    - Tone-specific call-to-action
    
    **Available Tones:**
    - **Luxury**: Sophisticated, exclusive, prestige-focused
    - **Family Home**: Warm, practical, safety-focused
    - **Investor**: Analytical, ROI-focused, data-driven
    - **Coastal**: Evocative, lifestyle-focused, beach-oriented
    - **Rural**: Peaceful, nature-focused, privacy-oriented
    """
    
    # Stage 1 — Fast pre-check before AI generation
    CreditService.check_credits(user, cost=3)

    # Fetch listing profile
    listing = db.query(RealEstateListing).filter(
        RealEstateListing.id == request.listing_id,
        RealEstateListing.user_id == user.id,
    ).first()
    
    if not listing:
        raise HTTPException(
            status_code=404,
            detail="Listing profile not found or does not belong to you"
        )
    
    try:
        # Convert listing model to dict for service
        listing_data = {
            "property_type": listing.property_type,
            "address": listing.address,
            "bedrooms": listing.bedrooms,
            "bathrooms": listing.bathrooms,
            "square_feet": listing.square_feet,
            "price": listing.price,
            "key_features": listing.key_features,
            "tone": listing.tone,
            "lot_size": listing.lot_size,
            "year_built": listing.year_built,
            "parking": listing.parking,
            "neighborhood_highlights": listing.neighborhood_highlights,
            "special_features": listing.special_features
        }
        
        # Generate listing
        result = generate_real_estate_listing(listing_data)

        # Stage 2 — Atomic locked deduction after generation
        remaining = CreditService.deduct_credits(user.id, cost=3, db=db)
        
        return {
            "property_address": result["property_address"],
            "headline": result["headline"],
            "short_description": result["short_description"],
            "full_listing": result["full_listing"],
            "key_selling_points": result["key_selling_points"],
            "call_to_action": result["call_to_action"],
            "remaining": remaining
        }
        
    except ValueError as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate listing: {str(e)}"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"An unexpected error occurred: {str(e)}"
        )