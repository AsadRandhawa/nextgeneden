from sqlalchemy import Column, String, DateTime, func, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSON
from sqlalchemy.orm import relationship
import uuid
from app.database import Base

class OnboardingSurvey(Base):
    __tablename__ = "onboarding_surveys"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True
    )
    
    based_in = Column(String, nullable=True)
    description = Column(String, nullable=True)
    work_type = Column(String, nullable=True)
    main_goal = Column(JSON, nullable=True)  # Storing as JSON list
    ai_comfort = Column(String, nullable=True)
    ai_response_preference = Column(String, nullable=True)
    
    created_at = Column(DateTime, default=func.now())

    # Relationship to user
    user = relationship("User", backref="onboarding_survey")
