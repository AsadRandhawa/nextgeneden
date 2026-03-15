from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey, Enum, JSON, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
import uuid

from app.database import Base
from app.models.enums import SubscriptionPlan, BillingCycle


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True
    )

    # =========================================================
    # PLAN & CREDITS
    # =========================================================
    plan = Column(
        Enum(SubscriptionPlan, name="subscription_plan"),
        default=SubscriptionPlan.starter,
        nullable=False,
        index=True
    )
    usage_limit = Column(Integer, default=700)      # Monthly credit limit (100 starter, 500 business, custom enterprise)
    usage_count = Column(Integer, default=0)        # Credits used this month
    
    # ✅ NEW: Custom credits for enterprise plan (3000-10000)
    # Only populated for enterprise subscriptions
    # For starter/business, this is null and usage_limit is used instead
    custom_credits = Column(Integer, nullable=True)

    is_active = Column(Boolean, default=True)       # Is subscription currently active?

    # =========================================================
    # STRIPE CUSTOMER & SUBSCRIPTION TRACKING
    # =========================================================
    stripe_customer_id = Column(String(255), nullable=True, unique=True, index=True)
    stripe_subscription_id = Column(String(255), nullable=True, unique=True)
    stripe_price_id = Column(String(255), nullable=True)     # Which Stripe price was subscribed to
    stripe_payment_method_id = Column(String(255), nullable=True)

    # =========================================================
    # BILLING CYCLE & PRICING (✅ NEW)
    # =========================================================
    billing_cycle = Column(
        Enum(BillingCycle, name="billing_cycle"),
        default=BillingCycle.monthly,
        nullable=False
    )
    
    # ✅ NEW: Price paid for this subscription (snapshot of price at purchase time)
    # This is immutable - once a subscription is purchased, the price doesn't change
    # Stored as Numeric for precision (avoids floating point errors)
    price_paid = Column(Numeric(10, 2), nullable=True)  # Price in USD (e.g. 29.00, 279.00)
    
    # ✅ NEW: Discount percentage applied to this subscription
    # Typically 20 for annual billing, 0 for monthly
    discount_percentage = Column(Integer, default=0)

    # =========================================================
    # RENEWAL & BILLING DATES
    # =========================================================
    renewal_date = Column(DateTime(timezone=True), nullable=True)  # When next renewal happens (from Stripe)
    last_payment_date = Column(DateTime(timezone=True), nullable=True)  # When was last successful payment
    next_billing_date = Column(DateTime(timezone=True), nullable=True)  # User-friendly next billing date
    auto_renew = Column(Boolean, default=True)    # Should subscription auto-renew?

    # ✅ NEW: Track cancellation intent
    # When user cancels, we set this to True and Stripe sets cancel_at_period_end=True
    # At renewal_date, subscription ends (customer.subscription.deleted webhook fires)
    cancel_at_period_end = Column(Boolean, default=False)

    # =========================================================
    # CANCELLATION TRACKING
    # =========================================================
    cancellation_date = Column(DateTime(timezone=True), nullable=True)    # When did user cancel?
    cancellation_reason = Column(String(500), nullable=True)   # Why did they cancel?

    # =========================================================
    # PAYMENT STATUS
    # =========================================================
    # Possible values: pending, succeeded, failed, past_due, cancelled
    # - pending: Payment in progress
    # - succeeded: Last payment successful
    # - failed: Last payment failed (user will be retried)
    # - past_due: Payment failed and overdue (subscription at risk)
    # - cancelled: Subscription cancelled by user or Stripe
    payment_status = Column(String(50), default="pending")
    payment_error_message = Column(String(500), nullable=True)

    # =========================================================
    # TIMESTAMPS
    # =========================================================
    expires_at = Column(DateTime(timezone=True), nullable=True)  # DEPRECATED: Use renewal_date instead
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

    # =========================================================
    # METADATA (FOR AUDIT TRAIL & FUTURE USE)
    # =========================================================
    # Stores additional subscription data from Stripe (e.g., metadata, custom fields, pricing notes)
    # Example: {"selected_credits": 5000, "quote_id": "quote_xyz", "sales_contact": "john@company.com"}
    subscription_metadata = Column(JSON, nullable=True)

    def __repr__(self):
        return f"<Subscription {self.id} - {self.plan.value} ({self.billing_cycle.value})>"