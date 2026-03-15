from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid

from app.database import Base


class PromoCode(Base):
    """
    Represents an admin‑created promotional code that grants a fixed amount of
    credits when redeemed.  Admins can set usage limits and validity windows.
    """
    __tablename__ = "promo_codes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    code = Column(String, nullable=False, unique=True, index=True)
    credit_amount = Column(Integer, nullable=False)  # credits granted per redemption

    # redemption caps
    max_uses = Column(Integer, nullable=True)   # None means unlimited
    current_uses = Column(Integer, default=0)

    # validity period
    starts_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)

    is_active = Column(Boolean, default=True)

    description = Column(String, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime, default=datetime.now(timezone.utc), index=True)

    def __repr__(self):
        return f"<PromoCode {self.code} ({self.credit_amount} credits)>"

    def is_valid(self) -> bool:
        """Return `True` if the code is currently redeemable."""
        if not self.is_active:
            return False
        now = datetime.now(timezone.utc)
        if self.starts_at and now < self.starts_at:
            return False
        if self.expires_at and now > self.expires_at:
            return False
        if self.max_uses is not None and self.current_uses >= self.max_uses:
            return False
        return True
