from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models.user import User
from app.models.product_description_business import ProductDescriptionBusiness
from app.utils.security import get_current_user
from app.services.credit_service import CreditService
from app.schemas.paid.product_description import (
    ProductDescriptionBusinessCreate,
    ProductDescriptionBusinessUpdate,
    ProductDescriptionBusinessResponse,
    ProductDescriptionGenerateRequest,
    ProductDescriptionResponse
)
from app.services.paid.product_description_service import generate_product_description

router = APIRouter(
    prefix="/paid/product-description",
    tags=["Paid Tools - Product Description Generator"]
)


# ==========================================
# CRUD ENDPOINTS FOR BUSINESS PROFILES
# ==========================================

@router.post("/businesses", response_model=ProductDescriptionBusinessResponse)
def create_business_profile(
    request: ProductDescriptionBusinessCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new business profile for product description generation"""
    
    # Check if business name already exists for this user
    existing = db.query(ProductDescriptionBusiness).filter(
        ProductDescriptionBusiness.user_id == user.id,
        ProductDescriptionBusiness.business_name == request.business_name,
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Business profile '{request.business_name}' already exists"
        )
    
    # Create new business profile
    business = ProductDescriptionBusiness(
        user_id=user.id,
        business_name=request.business_name,
        product_category=request.product_category,
        target_audience=request.target_audience,
        tone=request.tone,
        brand_name=request.brand_name,
        price_range=request.price_range,
        seo_keywords=request.seo_keywords
    )
    
    db.add(business)
    db.commit()
    db.refresh(business)
    
    return business


@router.get("/businesses", response_model=List[ProductDescriptionBusinessResponse])
def list_business_profiles(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all business profiles for the current user"""
    
    businesses = db.query(ProductDescriptionBusiness).filter(
        ProductDescriptionBusiness.user_id == user.id,
    ).order_by(ProductDescriptionBusiness.created_at.desc()).all()
    
    return businesses


@router.get("/businesses/{business_id}", response_model=ProductDescriptionBusinessResponse)
def get_business_profile(
    business_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific business profile by ID"""
    
    business = db.query(ProductDescriptionBusiness).filter(
        ProductDescriptionBusiness.id == business_id,
        ProductDescriptionBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    return business


@router.put("/businesses/{business_id}", response_model=ProductDescriptionBusinessResponse)
def update_business_profile(
    business_id: str,
    request: ProductDescriptionBusinessUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a business profile"""
    
    business = db.query(ProductDescriptionBusiness).filter(
        ProductDescriptionBusiness.id == business_id,
        ProductDescriptionBusiness.user_id == user.id,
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
    """Delete a business profile (soft delete)"""
    
    business = db.query(ProductDescriptionBusiness).filter(
        ProductDescriptionBusiness.id == business_id,
        ProductDescriptionBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    
    db.delete(business)
    db.commit()
    
    return {"message": "Business profile deleted successfully"}


# GENERATION ENDPOINT

@router.post("/generate", response_model=ProductDescriptionResponse)
def generate_product_description_tool(
    request: ProductDescriptionGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate product description using saved business profile"""

    # Validate image count
    if request.product_images and len(request.product_images) > 10:
        raise HTTPException(
            status_code=400,
            detail="Maximum 10 product images allowed"
        )

    # Stage 1 — Fast pre-check before AI generation
    CreditService.check_credits(user, cost=3)

    # Fetch business profile
    business = db.query(ProductDescriptionBusiness).filter(
        ProductDescriptionBusiness.id == request.business_id,
        ProductDescriptionBusiness.user_id == user.id,
    ).first()
    
    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business profile not found or does not belong to you"
        )
    
    try:
        # Convert business model + request to dict for service
        product_data = {
            "product_name": request.product_name,
            "product_category": business.product_category,
            "key_features": request.key_features,
            "target_audience": business.target_audience,
            "tone": business.tone,
            "brand_name": business.brand_name,
            "price_range": business.price_range,
            "seo_keywords": business.seo_keywords,
            "product_images": request.product_images
        }
        
        # Generate description
        result = generate_product_description(product_data)

        # Stage 2 — Atomic locked deduction after generation
        remaining = CreditService.deduct_credits(user.id, cost=3, db=db)
        
        return {
            "product_name": result["product_name"],
            "short_description": result["short_description"],
            "long_description": result["long_description"],
            "seo_title": result["seo_title"],
            "seo_meta_description": result["seo_meta_description"],
            "suggested_keywords": result["suggested_keywords"],
            "remaining": remaining
        }
        
    except ValueError as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate product description: {str(e)}"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"An unexpected error occurred: {str(e)}"
        )