from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
import uuid

from app.database import Base


class WebhookEvent(Base):
    __tablename__ = "webhook_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    # Stripe event ID (unique key to prevent duplicate processing)
    stripe_event_id = Column(String(255), unique=True, nullable=False, index=True)
    
    # Event type (customer.subscription.created, invoice.payment_succeeded, etc)
    event_type = Column(String(255), nullable=False, index=True)
    
    # User reference
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True
    )
    
    # Raw event data from Stripe
    event_data = Column(JSON, nullable=False)
    
    # Processing status
    processed = Column(Boolean, default=False)
    process_error = Column(String(1000), nullable=True)
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    processed_at = Column(DateTime(timezone=True), nullable=True)