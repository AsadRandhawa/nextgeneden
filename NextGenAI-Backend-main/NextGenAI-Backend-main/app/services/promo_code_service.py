from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from uuid import uuid4

from app.models.user import User
from app.models.promo_code import PromoCode
from app.models.promo_code_subscription import PromoCodeSubscription


class PromoCodeService:
    @staticmethod
    def create_promo_code(
        db: Session,
        code: str,
        credit_amount: int,
        max_uses: int | None = None,
        starts_at: datetime | None = None,
        expires_at: datetime | None = None,
        description: str | None = None,
        created_by: str | None = None,
    ) -> PromoCode:
        code = code.strip().upper()
        existing = db.query(PromoCode).filter(PromoCode.code == code).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Promo code already exists",
            )

        promo = PromoCode(
            id=str(uuid4()),
            code=code,
            credit_amount=credit_amount,
            max_uses=max_uses,
            starts_at=starts_at,
            expires_at=expires_at,
            description=description,
            created_by=created_by,
        )
        db.add(promo)
        db.commit()
        db.refresh(promo)
        return promo

    @staticmethod
    def get_promo_code(db: Session, promo_id: str) -> PromoCode | None:
        return db.query(PromoCode).filter(PromoCode.id == promo_id).first()

    @staticmethod
    def get_by_code(db: Session, code: str) -> PromoCode | None:
        return db.query(PromoCode).filter(PromoCode.code == code.upper()).first()

    @staticmethod
    def list_promo_codes(db: Session, active_only: bool = False, skip: int = 0, limit: int = 100) -> list[PromoCode]:
        query = db.query(PromoCode)
        if active_only:
            query = query.filter(PromoCode.is_active == True)
        return query.order_by(PromoCode.created_at.desc()).offset(skip).limit(limit).all()

    @staticmethod
    def update_promo_code(db: Session, promo_id: str, **updates) -> PromoCode:
        promo = PromoCodeService.get_promo_code(db, promo_id)
        if not promo:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo code not found")

        for field, value in updates.items():
            if hasattr(promo, field) and value is not None:
                setattr(promo, field, value)
        db.add(promo)
        db.commit()
        db.refresh(promo)
        return promo

    @staticmethod
    def delete_promo_code(db: Session, promo_id: str) -> None:
        promo = PromoCodeService.get_promo_code(db, promo_id)
        if not promo:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo code not found")
        db.delete(promo)
        db.commit()

    # -----------------------------------------------------------------
    # Redemption helpers
    # -----------------------------------------------------------------

    @staticmethod
    def validate_promo_code(db: Session, code: str) -> PromoCode:
        promo = PromoCodeService.get_by_code(db, code)
        if not promo or not promo.is_valid():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Promo code is invalid or expired",
            )
        return promo

    @staticmethod
    def redeem_promo_code(db: Session, user_id: str, code: str, user: User) -> PromoCodeSubscription:
        """Validate and redeem a code for a user, returning the new subscription.

        Raises HTTPException if:
        - User has an active paid subscription (promo codes only for non-subscribers)
        - Invalid code or if the user has already redeemed it
        (one redemption per user enforced here).  The caller should call this
        inside a transaction / with_for_update() if concurrency is a concern.
        """
        # Block users with active paid subscriptions from redeeming promo codes
        if user.subscription and user.subscription.is_active and user.subscription.payment_status == "succeeded":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Users with active subscriptions cannot redeem promo codes. Please use your subscription credits first."
            )

        promo = PromoCodeService.validate_promo_code(db, code)

        # check existing redemption for this user and promo
        existing = db.query(PromoCodeSubscription).filter(
            PromoCodeSubscription.user_id == user_id,
            PromoCodeSubscription.promo_code_id == promo.id,
        ).first()

        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Promo code already redeemed by this user",
            )

        # increment global counter
        if promo.max_uses is not None:
            promo.current_uses += 1

        sub = PromoCodeSubscription(
            id=str(uuid4()),
            user_id=user_id,
            promo_code_id=promo.id,
            usage_limit=promo.credit_amount,
            expires_at=promo.expires_at,
        )
        db.add(sub)
        db.add(promo)
        db.commit()
        db.refresh(sub)
        return sub

    @staticmethod
    def get_user_active_promo(db: Session, user_id: str) -> PromoCodeSubscription | None:
        """Return an active promo subscription for the user if one exists."""
        now = datetime.now(timezone.utc)
        return (
            db.query(PromoCodeSubscription)
            .filter(PromoCodeSubscription.user_id == user_id,
                    PromoCodeSubscription.is_active == True)
            .filter(
                (PromoCodeSubscription.expires_at == None)
                | (PromoCodeSubscription.expires_at > now)
            )
            .order_by(PromoCodeSubscription.redeemed_at.desc())
            .first()
        )
