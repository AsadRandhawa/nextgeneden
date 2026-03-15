from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from uuid import UUID

class ProductDescriptionBusinessCreate(BaseModel):
    business_name: str = Field(..., min_length=1, max_length=200, example="My Ecommerce Store")
    product_category: str = Field(..., example="Electronics")
    target_audience: str = Field(..., max_length=300, example="Tech-savvy professionals aged 25-40")
    tone: str = Field(..., example="Professional and persuasive")
    brand_name: Optional[str] = Field(None, example="TechBrand")
    price_range: Optional[str] = Field(None, example="$50-$100")
    seo_keywords: Optional[List[str]] = Field(
        None,
        max_items=10,
        example=["wireless headphones", "bluetooth headphones"]
    )

class ProductDescriptionBusinessUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=1, max_length=200)
    product_category: Optional[str] = None
    target_audience: Optional[str] = None
    tone: Optional[str] = None
    brand_name: Optional[str] = None
    price_range: Optional[str] = None
    seo_keywords: Optional[List[str]] = None

class ProductDescriptionBusinessResponse(BaseModel):
    id: UUID
    user_id: UUID
    business_name: str
    product_category: str
    target_audience: str
    tone: str
    brand_name: Optional[str]
    price_range: Optional[str]
    seo_keywords: Optional[List[str]]
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class ProductDescriptionGenerateRequest(BaseModel):
    business_id: str = Field(..., description="UUID of the business profile to use")
    product_name: str = Field(..., example="Wireless Bluetooth Headphones")
    key_features: List[str] = Field(
        ...,
        min_items=1,
        max_items=15,
        example=["Noise cancellation", "40-hour battery life"]
    )
    product_images: Optional[List[str]] = Field(
        None,
        max_items=10,
        description="Base64 encoded images (max 10)",
        example=[]
    )

# ==============================
# REQUEST SCHEMA (Frontend → API)
# ==============================
class ProductDescriptionRequest(BaseModel):
    product_name: str = Field(..., example="Wireless Bluetooth Headphones")
    product_category: str = Field(..., example="Electronics")
    key_features: List[str] = Field(
        ..., 
        min_items=1,
        max_items=10,
        example=[
            "Noise cancellation",
            "40-hour battery life",
            "Comfortable ear cushions",
            "Foldable design"
        ]
    )
    target_audience: str = Field(..., example="Tech enthusiasts and commuters")
    tone: str = Field(..., example="Professional and persuasive")
    brand_name: Optional[str] = Field(None, example="SoundWave")
    price_range: Optional[str] = Field(None, example="$50-$100")
    seo_keywords: Optional[List[str]] = Field(
        None,
        max_items=10,
        example=["wireless headphones", "bluetooth headphones", "noise cancelling"]
    )
    product_images: Optional[List[str]] = Field(
        None,
        max_items=10,
        description="Base64 encoded images (max 10)",
        example=[]
    )

# ==============================
# RESPONSE STRUCTURE (API → Frontend)
# ==============================
class ProductDescriptionResponse(BaseModel):
    product_name: str
    short_description: str  # 50-100 words for product cards
    long_description: str   # 200-300 words for product pages
    seo_title: str          # SEO-optimized title (under 60 chars)
    seo_meta_description: str  # Meta description (under 160 chars)
    suggested_keywords: List[str]  # Additional SEO keywords (5-8)
    remaining: Optional[int]  # Remaining credits (None if unlimited)