from sqlalchemy import Column, String, Boolean, Index, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    username = Column(String, unique=True, nullable=False, index=True)
    email = Column(String, unique=True, nullable=False, index=True)

    hashed_password = Column(String, nullable=False)
    role = Column(String, default="user", nullable=False, index=True)
    is_active = Column(Boolean, default=True)
    
    # =========================================================
    # ONBOARDING TRACKING
    # =========================================================
    has_completed_onboarding = Column(Boolean, default=False, index=True)
    onboarding_completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    subscription = relationship(
        "Subscription",
        backref="user",
        uselist=False,
        cascade="all, delete-orphan"
    )

    sessions = relationship(
        "UserSession",
        backref="user",
        cascade="all, delete-orphan"
    )

    # ------------------------------------------------------------
    # PROMO CODE SUBSCRIPTIONS (temporary credit grants)
    # ------------------------------------------------------------
    promo_subscriptions = relationship(
        "PromoCodeSubscription",
        backref="user",
        cascade="all, delete-orphan"
    )

    social_calendar_businesses = relationship(
        "SocialCalendarBusiness",
        back_populates="user",
        cascade="all, delete-orphan"
    )

    product_description_businesses = relationship(
    "ProductDescriptionBusiness",
    back_populates="user",
    cascade="all, delete-orphan"
    )

    market_research_businesses = relationship(
    "MarketResearchBusiness",
    back_populates="user",
    cascade="all, delete-orphan"
    )

    video_script_businesses = relationship(
        "VideoScriptBusiness",
        back_populates="user",
        cascade="all, delete-orphan"
    )

    real_estate_listings = relationship(
        "RealEstateListing",
        back_populates="user",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        # Composite index for admin queries filtering by role + is_active
        Index("ix_users_role_is_active", "role", "is_active"),
    )