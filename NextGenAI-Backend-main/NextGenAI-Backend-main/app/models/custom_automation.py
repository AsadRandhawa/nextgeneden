from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid

from app.database import Base


class CustomAutomation(Base):
    """
    Stores Custom Business Automation applications submitted by users.

    This is NOT a subscription — it's a business onboarding form.
    The internal team reviews each submission and sends a tailored proposal.

    Flow:
        User submits form → Stored here → Team reviews → Custom proposal sent
    """
    __tablename__ = "custom_automations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Business details
    business_name = Column(String, nullable=False)
    industry = Column(String, nullable=False)
    company_size = Column(String, nullable=True)       # e.g. "1-10", "11-50", "51-200"
    revenue_range = Column(String, nullable=True)      # e.g. "$100k-$500k"
    current_software_stack = Column(String, nullable=True)
    automation_goals = Column(String, nullable=False)

    # Contact details
    contact_name = Column(String, nullable=True)
    contact_email = Column(String, nullable=False)
    contact_phone = Column(String, nullable=True)

    # Status tracking (for internal team use)
    status = Column(String, default="pending")         # pending | reviewed | proposal_sent | closed

    submitted_at = Column(DateTime(timezone=True), default=datetime.now(timezone.utc))

    def __repr__(self):
        return f"<CustomAutomation {self.business_name} ({self.status})>"