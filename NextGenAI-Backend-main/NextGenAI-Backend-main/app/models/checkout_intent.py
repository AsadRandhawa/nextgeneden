from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid
from app.database import Base


class CheckoutIntent(Base):
    """
    Temporary storage for checkout sessions (24-hour expiry).

    Flow:
    1. User initiates checkout → Create CheckoutIntent
    2. Create Stripe session → Return checkout URL
    3. User pays in Stripe
    4. Stripe redirects to /success → Verify payment
    5. If verified → Create Subscription (not before!)
    6. Delete CheckoutIntent → Done
    """
    __tablename__ = "checkout_intents"

    id = Column(String, primary_key=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)

    plan = Column(String, nullable=False)           # "starter", "business", "enterprise"
    billing_cycle = Column(String, nullable=False)  # "monthly", "annual"
    custom_credits = Column(Integer, nullable=True)  # Only for enterprise

    price_paid = Column(Float, nullable=False)
    discount_percentage = Column(Integer, default=0)

    created_at = Column(DateTime, default=datetime.now(timezone.utc), index=True)
    expires_at = Column(DateTime, index=True)  # 24 hours after creation

    def is_expired(self) -> bool:
        return datetime.now(timezone.utc) > self.expires_at

    def __repr__(self):
        return f"<CheckoutIntent {str(self.id)[:8]}... user={self.user_id} plan={self.plan}>"