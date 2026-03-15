from sqlalchemy import Column, Integer, String, Text, ForeignKey, Float, DateTime, func
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Dashboard(Base):
    __tablename__ = "dashboards"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=True)
    title = Column(String(255), nullable=False)
    summary = Column(Text, nullable=True)
    total_candidates = Column(Integer, nullable=True)
    avg_score = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # --- Relationships ---
    job = relationship("Job", back_populates="dashboards")

    candidates = relationship(
        "Candidate",
        back_populates="dashboard",
        cascade="all, delete-orphan",  # 🔥 ensures candidates are deleted with dashboard
        passive_deletes=True,
    )
