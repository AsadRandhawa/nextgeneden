from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
    DateTime,
    func,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base


class Candidate(Base):
    __tablename__ = "candidates"

    # --- Columns ---
    id = Column(Integer, primary_key=True, index=True)
    dashboard_id = Column(
        Integer,
        ForeignKey("dashboards.id", ondelete="CASCADE"),  # 🔄 delete candidates when dashboard is deleted
        nullable=False,
        index=True,
    )
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True, index=True)
    phone_number = Column(String(30), nullable=True)
    ai_score = Column(Integer, default=0)
    strengths = Column(Text, nullable=True)
    weaknesses = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    recommendation = Column(Text, nullable=True)
    breakdown_skills_experience_rating = Column(Integer, default=0)
    breakdown_skills_experience_reason = Column(Text, nullable=True)
    breakdown_education_rating = Column(Integer, default=0)
    breakdown_education_reason = Column(Text, nullable=True)
    missing_requirements = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # --- Relationships ---
    dashboard = relationship(
        "Dashboard",
        back_populates="candidates",
        passive_deletes=True,
    )

    # --- Constraints ---
    __table_args__ = (
        UniqueConstraint(
            "dashboard_id",
            "email",
            name="uq_candidate_email_per_dashboard",
        ),
    )
