from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid
from app.database import Base


class CreditResetSchedule(Base):
    """
    Monthly credit reset tracking for annual subscriptions only.

    Annual plans give fresh credits every 30 days, not once per year.
    Example — Business Annual ($949/year): User gets 2000 credits/month,
    reset on day 31, 61, 91... up to month 12, then Stripe auto-renews.
    """
    __tablename__ = "credit_reset_schedules"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id"), unique=True, index=True)

    last_reset_at = Column(DateTime(timezone=True), nullable=True, index=True)
    next_reset_at = Column(DateTime(timezone=True), index=True)

    reset_count = Column(Integer, default=0)  # How many times reset so far
    credits_per_reset = Column(Integer)        # Credits given per monthly reset

    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime, default=datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=datetime.now(timezone.utc),
                        onupdate=datetime.now(timezone.utc))

    def __repr__(self):
        return f"<CreditResetSchedule sub={self.subscription_id} next_reset={self.next_reset_at}>"