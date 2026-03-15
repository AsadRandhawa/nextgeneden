from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum
from datetime import datetime
from uuid import UUID

# ==============================
# LISTING TONE ENUM
# ==============================
class ListingTone(str, Enum):
    luxury = "Luxury"
    family_home = "Family Home"
    investor = "Investor"
    coastal = "Coastal"
    rural = "Rural"

# ==============================
# CREATE LISTING PROFILE SCHEMA
# ==============================
class RealEstateListingCreate(BaseModel):
    profile_name: str = Field(..., min_length=1, max_length=200, example="Ocean View Luxury Home")
    property_type: str = Field(..., example="Single Family Home")
    address: str = Field(..., max_length=300, example="123 Ocean View Drive, Miami, FL")
    bedrooms: int = Field(..., ge=0, le=20, example=4)
    bathrooms: float = Field(..., ge=0, le=20, example=3.5)
    square_feet: int = Field(..., ge=100, le=50000, example=2500)
    price: str = Field(..., example="$850,000")
    key_features: List[str] = Field(
        ...,
        min_items=1,
        max_items=15,
        example=[
            "Ocean views",
            "Gourmet kitchen",
            "Walk-in closets",
            "Smart home technology"
        ]
    )
    tone: ListingTone = Field(..., example="Luxury")
    
    # Optional fields
    lot_size: Optional[str] = Field(None, example="0.5 acres")
    year_built: Optional[int] = Field(None, ge=1800, le=2030, example=2020)
    parking: Optional[str] = Field(None, example="2-car garage")
    neighborhood_highlights: Optional[str] = Field(
        None,
        example="Top-rated schools, shopping centers, parks nearby"
    )
    special_features: Optional[str] = Field(
        None,
        example="Recently renovated, energy-efficient appliances"
    )

# ==============================
# UPDATE LISTING PROFILE SCHEMA
# ==============================
class RealEstateListingUpdate(BaseModel):
    profile_name: Optional[str] = Field(None, min_length=1, max_length=200)
    property_type: Optional[str] = None
    address: Optional[str] = Field(None, max_length=300)
    bedrooms: Optional[int] = Field(None, ge=0, le=20)
    bathrooms: Optional[float] = Field(None, ge=0, le=20)
    square_feet: Optional[int] = Field(None, ge=100, le=50000)
    price: Optional[str] = None
    key_features: Optional[List[str]] = Field(None, max_items=15)
    tone: Optional[ListingTone] = None
    lot_size: Optional[str] = None
    year_built: Optional[int] = Field(None, ge=1800, le=2030)
    parking: Optional[str] = None
    neighborhood_highlights: Optional[str] = None
    special_features: Optional[str] = None

# ==============================
# LISTING PROFILE RESPONSE SCHEMA
# ==============================
class RealEstateListingResponse(BaseModel):
    id: UUID
    user_id: UUID
    profile_name: str
    property_type: str
    address: str
    bedrooms: int
    bathrooms: float
    square_feet: int
    price: str
    key_features: List[str]
    tone: str
    lot_size: Optional[str]
    year_built: Optional[int]
    parking: Optional[str]
    neighborhood_highlights: Optional[str]
    special_features: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# ==============================
# GENERATION REQUEST SCHEMA
# ==============================
class RealEstateListingGenerateRequest(BaseModel):
    listing_id: str = Field(..., description="UUID of the real estate listing profile to use")

# ==============================
# GENERATION RESPONSE STRUCTURE
# ==============================
class RealEstateListingGenerationResponse(BaseModel):
    property_address: str
    headline: str                   # Attention-grabbing headline (10-15 words)
    short_description: str          # Brief overview (50-100 words)
    full_listing: str               # Complete listing (200-350 words)
    key_selling_points: List[str]   # 3-5 bullet points
    call_to_action: str             # Strong CTA tailored to tone
    remaining: Optional[int]        # Remaining credits (None if unlimited)
