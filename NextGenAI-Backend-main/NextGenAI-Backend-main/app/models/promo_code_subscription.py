from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid

from app.database import Base


class PromoCodeSubscription(Base):
    """
    A per‑user record created when a promo code is redeemed.  Tracks credits and
    expiration separately from normal paid subscriptions.
    """
    __tablename__ = "promo_code_subscriptions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    promo_code_id = Column(UUID(as_uuid=True), ForeignKey("promo_codes.id", ondelete="SET NULL"), index=True, nullable=False)

    usage_limit = Column(Integer, nullable=False)
    usage_count = Column(Integer, default=0)

    is_active = Column(Boolean, default=True)
    redeemed_at = Column(DateTime(timezone=True), default=datetime.now(timezone.utc))
    expires_at = Column(DateTime(timezone=True), nullable=True)

    def remaining(self) -> int:
        """Return remaining credits (usage_limit - usage_count)."""
        return self.usage_limit - self.usage_count

    def __repr__(self):
        return f"<PromoCodeSubscription user={self.user_id} code={self.promo_code_id} credits={self.usage_limit}>"
