from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.database import Base

class SocialCalendarBusiness(Base):
    __tablename__ = "social_calendar_businesses"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Business information
    business_name = Column(String(200), nullable=False)
    business_niche = Column(String(200), nullable=False)
    goal = Column(Text, nullable=False)
    tone = Column(String(100), nullable=False)
    platforms = Column(JSON, nullable=False)  # List of platforms
    
    # Optional fields
    target_audience = Column(Text, nullable=True)
    month = Column(String(50), nullable=True)
    business_website = Column(String(500), nullable=True)
    linkedin_url = Column(String(500), nullable=True)
    instagram_url = Column(String(500), nullable=True)
    
    # Metadata
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="social_calendar_businesses")