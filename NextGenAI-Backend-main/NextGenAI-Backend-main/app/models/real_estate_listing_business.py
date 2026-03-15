from sqlalchemy import Column, String, Text, Integer, Float, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.database import Base

class RealEstateListing(Base):
    __tablename__ = "real_estate_listings"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Listing information
    profile_name = Column(String(200), nullable=False)
    property_type = Column(String(100), nullable=False)
    address = Column(String(300), nullable=False)
    bedrooms = Column(Integer, nullable=False)
    bathrooms = Column(Float, nullable=False)
    square_feet = Column(Integer, nullable=False)
    price = Column(String(100), nullable=False)
    
    # Key features and amenities
    key_features = Column(JSON, nullable=False)  # List of features
    tone = Column(String(50), nullable=False)  # Luxury, Family Home, Investor, Coastal, Rural
    
    # Optional fields
    lot_size = Column(String(100), nullable=True)
    year_built = Column(Integer, nullable=True)
    parking = Column(String(200), nullable=True)
    neighborhood_highlights = Column(Text, nullable=True)
    special_features = Column(Text, nullable=True)
    
    # Metadata
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="real_estate_listings")