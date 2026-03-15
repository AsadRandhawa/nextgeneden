from sqlalchemy.orm import Session
from sqlalchemy import func
from uuid import UUID
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException

from app.models.user import User
from app.models.subscription import Subscription
from app.models.enums import SubscriptionPlan
from app.core.cache import cache_get, cache_set, CacheKeys


class AdminService:

    # =========================
    # USERS
    # =========================
    @staticmethod
    def get_all_users(db: Session, skip: int, limit: int):
        users = db.query(User).offset(skip).limit(limit).all()

        # Inject usage_today dynamically
        for user in users:
            if user.subscription:
                user.subscription.usage_today = user.subscription.usage_count

        return users

    @staticmethod
    def get_user_by_id(db: Session, user_id: UUID):
        user = db.query(User).filter(User.id == user_id).first()

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        if user.subscription:
            user.subscription.usage_today = user.subscription.usage_count

        return user

    # =========================
    # SUBSCRIPTIONS
    # =========================
    @staticmethod
    def update_subscription(db: Session, user_id: UUID, sub_data):
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        subscription = db.query(Subscription).filter(
            Subscription.user_id == user.id
        ).first()

        expires_at = (
            datetime.now(timezone.utc) + timedelta(days=30)
            if sub_data.plan == SubscriptionPlan.premium
            else None
        )

        if not subscription:
            subscription = Subscription(
                user_id=user.id,
                plan=sub_data.plan,
                usage_limit=sub_data.usage_limit,
                is_active=sub_data.is_active,
                usage_count=0,
                expires_at=expires_at,
            )
            db.add(subscription)
        else:
            subscription.plan = sub_data.plan
            subscription.usage_limit = sub_data.usage_limit
            subscription.is_active = sub_data.is_active
            subscription.expires_at = expires_at

        db.commit()
        db.refresh(user)

        # Inject runtime field
        if user.subscription:
            user.subscription.usage_today = user.subscription.usage_count

        return user

    @staticmethod
    def reset_usage(db: Session, user_id: UUID):
        subscription = db.query(Subscription).filter(
            Subscription.user_id == user_id
        ).first()

        if not subscription:
            raise HTTPException(status_code=404, detail="Subscription not found")

        subscription.usage_count = 0
        db.commit()

        return True

    # =========================
    # DELETE USER
    # =========================
    @staticmethod
    def delete_user(db: Session, user_id: UUID):
        user = db.query(User).filter(User.id == user_id).first()

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        if user.role == "admin":
            raise HTTPException(status_code=403, detail="Cannot delete admin users")

        db.delete(user)
        db.commit()

        return True

    # =========================
    # DASHBOARD STATS
    # =========================
    @staticmethod
    def get_dashboard_stats(db: Session):
        # Cache check — stats are expensive, refresh every 5 minutes
        cached = cache_get(CacheKeys.ADMIN_STATS)
        if cached:
            return cached

        # SQL COUNT queries — far more efficient than loading all rows into Python
        # Old approach: db.query(Subscription).all() loaded every subscription into RAM
        # New approach: DB does the counting, only a single integer comes back per query
        total_users = db.query(func.count(User.id)).filter(
            User.role == "user"
        ).scalar()

        free_users = db.query(func.count(Subscription.id)).filter(
            Subscription.plan == SubscriptionPlan.free
        ).scalar()

        premium_users = db.query(func.count(Subscription.id)).filter(
            Subscription.plan != SubscriptionPlan.free
        ).scalar()

        active_subscriptions = db.query(func.count(Subscription.id)).filter(
            Subscription.is_active == True
        ).scalar()

        revenue_estimate = premium_users * 9.99

        result = {
            "total_users": total_users,
            "free_users": free_users,
            "premium_users": premium_users,
            "active_subscriptions": active_subscriptions,
            "monthly_revenue_estimate": round(revenue_estimate, 2),
        }

        # Cache for 5 minutes
        cache_set(CacheKeys.ADMIN_STATS, result, ttl=CacheKeys.ADMIN_STATS_TTL)

        return result