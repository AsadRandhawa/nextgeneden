from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.database import Base

class VideoScriptBusiness(Base):
    __tablename__ = "video_script_businesses"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Video script information
    profile_name = Column(String(200), nullable=False)
    video_type = Column(String(100), nullable=False)  # Short-Form, Long-Form, Hook Only
    topic = Column(String(200), nullable=False)
    video_style = Column(String(100), nullable=False)  # Educational, Entertaining, etc.
    target_audience = Column(Text, nullable=False)
    
    # Optional fields
    video_length = Column(String(100), nullable=True)
    key_points = Column(JSON, nullable=True)  # List of key points
    tone = Column(String(200), nullable=True)
    call_to_action = Column(Text, nullable=True)
    brand_name = Column(String(200), nullable=True)
    additional_notes = Column(Text, nullable=True)
    
    # Metadata
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="video_script_businesses")