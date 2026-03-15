from sqlalchemy import Column, String, DateTime, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timedelta, timezone
import uuid

from app.database import Base


class VerificationCode(Base):
    __tablename__ = "verification_codes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, nullable=False, index=True)
    code = Column(String(6), nullable=False)  # 6-digit code
    
    # User data stored temporarily until verification
    username = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    
    is_verified = Column(Boolean, default=False)
    is_used = Column(Boolean, default=False)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    expires_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc) + timedelta(minutes=10))
    
    def is_expired(self):
        now = datetime.now(timezone.utc)
        expires = self.expires_at
        # Handle legacy naive datetimes already in the database
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        return now > expires