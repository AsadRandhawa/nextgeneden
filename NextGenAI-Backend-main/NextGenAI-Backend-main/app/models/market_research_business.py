from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.database import Base

class MarketResearchBusiness(Base):
    __tablename__ = "market_research_businesses"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Business information
    business_name = Column(String(200), nullable=False)
    industry = Column(String(200), nullable=False)
    research_type = Column(String(100), nullable=False)  # Competitor Analysis, SWOT, etc.
    target_market = Column(Text, nullable=False)
    
    # Optional fields
    business_description = Column(Text, nullable=True)
    key_competitors = Column(JSON, nullable=True)  # List of competitor names
    specific_questions = Column(Text, nullable=True)
    time_frame = Column(String(100), nullable=True)
    geographic_focus = Column(String(200), nullable=True)
    budget_range = Column(String(100), nullable=True)
    
    # Metadata
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="market_research_businesses")