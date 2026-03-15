from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid
from app.database import Base


class CreditLedger(Base):
    """
    Complete audit trail of all credit transactions.

    Operation types: DEDUCT, RESET, ADD, REFUND, ADJUST
    Used for compliance, support, analytics, and debugging.
    """
    __tablename__ = "credit_ledgers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)
    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id"), index=True, nullable=True)

    operation_type = Column(String, index=True)  # DEDUCT, RESET, ADD, REFUND, ADJUST
    amount = Column(Integer)                      # Credits changed (positive or negative)

    balance_before = Column(Integer)  # usage_count BEFORE this operation
    balance_after = Column(Integer)   # usage_count AFTER this operation

    reason = Column(String)                  # "tool_usage", "monthly_reset", "promo_code", etc.
    extra_data = Column(JSON, nullable=True)  # Additional context as JSON

    created_at = Column(DateTime, default=datetime.now(timezone.utc), index=True)

    def __repr__(self):
        return f"<CreditLedger {self.operation_type}: {self.user_id} {self.amount} credits>"