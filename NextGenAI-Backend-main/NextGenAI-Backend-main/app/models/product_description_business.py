from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.database import Base

class ProductDescriptionBusiness(Base):
    __tablename__ = "product_description_businesses"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Business/Product information
    business_name = Column(String(200), nullable=False)
    product_category = Column(String(200), nullable=False)
    target_audience = Column(String(300), nullable=False)
    tone = Column(String(100), nullable=False)
    
    # Optional fields
    brand_name = Column(String(100), nullable=True)
    price_range = Column(String(50), nullable=True)
    seo_keywords = Column(JSON, nullable=True)  # List of keywords
    
    # Metadata
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="product_description_businesses")