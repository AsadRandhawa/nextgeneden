from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.subscription import Subscription
from app.models.credit_ledger import CreditLedger
from app.models.credit_reset_schedule import CreditResetSchedule
from app.models.enums import BillingCycle
from app.core.cache import cache_delete, CacheKeys
from datetime import datetime, timezone, timedelta
from uuid import uuid4
import logging

logger = logging.getLogger(__name__)


class CreditService:
    """
    Centralized credit management with two-stage overdraft protection.

    STAGE 1 — check_credits()  : Fast pre-check, no lock, rejects obvious failures early.
    STAGE 2 — deduct_credits() : Atomic deduction under with_for_update() lock.

    Together they provide fast early rejection + guaranteed atomic deduction,
    preventing overdraft even under heavy concurrent load.
    """

    # -------------------------------------------------------------------------
    # STAGE 1: PRE-CHECK
    # -------------------------------------------------------------------------

    @staticmethod
    def check_credits(user, cost: int) -> None:
        """
        Fast pre-check before AI generation. No locking — not race-condition-safe alone.
        Always followed by deduct_credits() after the operation completes.

        Raises:
            HTTPException 403: Insufficient credits
            HTTPException 404: No active subscription
        """
        # choose active credit source: paid subscription preferred, otherwise promo code
        sub = None
        if user.subscription:
            sub = user.subscription
        else:
            # promo_subscriptions relationship is eagerly loaded by security.get_current_user
            for promo_sub in getattr(user, "promo_subscriptions", []):
                if promo_sub.is_active and (
                    promo_sub.expires_at is None or promo_sub.expires_at > datetime.now(timezone.utc)
                ):
                    sub = promo_sub
                    break

        if not sub:
            logger.warning("Credit check failed: no subscription or promo credits", extra={"user_id": str(user.id)})
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active subscription or promo credits found"
            )

        # if this is a paid subscription, verify status
        if hasattr(sub, "payment_status"):
            if not sub.is_active or sub.payment_status != "succeeded":
                logger.warning(
                    "Credit check failed: subscription not active",
                    extra={
                        "user_id": str(user.id),
                        "is_active": sub.is_active,
                        "payment_status": sub.payment_status
                    }
                )
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Your subscription is not yet active. Please complete payment to access this feature."
                )

        if sub.usage_limit is None:
            return  # Unlimited plan or promo with unbounded credits (unlikely)

        remaining = sub.usage_limit - sub.usage_count

        if remaining < cost:
            logger.warning(
                "Credit check failed: insufficient credits",
                extra={"user_id": str(user.id), "remaining": remaining, "required": cost}
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Not enough credits. You have {remaining} credits, but this tool requires {cost} credits."
            )

        logger.debug("Credit pre-check passed",
                     extra={"user_id": str(user.id), "cost": cost, "remaining": remaining})

    # -------------------------------------------------------------------------
    # STAGE 2: ATOMIC DEDUCTION
    # -------------------------------------------------------------------------

    @staticmethod
    def deduct_credits(user_id: str, cost: int, db: Session, reason: str = "tool_usage") -> int:
        """
        Atomic deduction after operation succeeds. Uses with_for_update() row lock.

        Steps:
        1. Lock subscription row — concurrent requests queue here
        2. Re-validate credits under lock — catches race conditions
        3. Deduct atomically
        4. Write CreditLedger entry
        5. Commit + invalidate cache

        Returns:
            Remaining credits after deduction (-1 for unlimited)

        Raises:
            HTTPException 403: Insufficient credits (race condition caught)
            HTTPException 404: Subscription not found
        """
        subscription = db.query(Subscription).filter(
            Subscription.user_id == user_id
        ).with_for_update().first()

        # if there's no paid subscription, try promo subscription
        if not subscription:
            from app.models.promo_code_subscription import PromoCodeSubscription

            promo_sub = db.query(PromoCodeSubscription).filter(
                PromoCodeSubscription.user_id == user_id
            ).with_for_update().first()

            if not promo_sub:
                logger.error("Deduction failed: subscription not found", extra={"user_id": str(user_id)})
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="No active subscription or promo credits found"
                )
            subscription = promo_sub

        # ✅ GATE: Re-check under lock — prevents race conditions where status changed
        if hasattr(subscription, "payment_status"):
            if not subscription.is_active or subscription.payment_status != "succeeded":
                logger.warning(
                    "Deduction failed: subscription not active",
                    extra={
                        "user_id": str(user_id),
                        "is_active": subscription.is_active,
                        "payment_status": subscription.payment_status
                    }
                )
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Your subscription is not yet active. Please complete payment to access this feature."
                )

        if subscription.usage_limit is None:
            logger.debug(f"Unlimited plan: no deduction needed for {user_id}")
            return -1

        remaining = subscription.usage_limit - subscription.usage_count

        if remaining < cost:
            logger.warning(
                "Deduction failed: race condition caught",
                extra={"user_id": str(user_id), "remaining": remaining, "required": cost}
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Not enough credits. You have {remaining} credits, but this tool requires {cost} credits."
            )

        balance_before = subscription.usage_count
        subscription.usage_count += cost
        # promo subscriptions don't have updated_at
        if hasattr(subscription, "updated_at"):
            subscription.updated_at = datetime.now(timezone.utc)

        extra = {}
        # include plan/billing only for paid subscriptions
        if hasattr(subscription, "plan"):
            extra["subscription_plan"] = subscription.plan.value
        if hasattr(subscription, "billing_cycle"):
            extra["billing_cycle"] = subscription.billing_cycle.value

        # Set subscription_id only for paid subscriptions; NULL for promo codes
        # This avoids FK violation when a PromoCodeSubscription ID doesn't exist in subscriptions table
        subscription_id = None
        if hasattr(subscription, "payment_status"):  # paid subscription has payment_status
            subscription_id = str(subscription.id)
        else:  # promo code subscription
            reason = f"{reason}:promo_code"

        ledger = CreditLedger(
            id=str(uuid4()),
            user_id=str(user_id),
            subscription_id=subscription_id,
            operation_type="DEDUCT",
            amount=cost,
            balance_before=balance_before,
            balance_after=subscription.usage_count,
            reason=reason,
            extra_data=extra or None
        )

        db.add(ledger)
        db.commit()
        cache_delete(CacheKeys.user_subscription(str(user_id)))

        remaining_after = subscription.usage_limit - subscription.usage_count

        logger.info(
            "Credits deducted successfully",
            extra={
                "user_id": str(user_id),
                "cost": cost,
                "balance_before": balance_before,
                "balance_after": subscription.usage_count,
                "remaining": remaining_after,
                "reason": reason
            }
        )

        return remaining_after

    # -------------------------------------------------------------------------
    # MONTHLY RESET (Annual plans only)
    # -------------------------------------------------------------------------

    @staticmethod
    def should_reset_monthly(subscription: Subscription, db: Session) -> bool:
        """
        Returns True if the annual subscription needs a monthly credit reset.
        """
        if subscription.billing_cycle != BillingCycle.annual:
            return False
        if not subscription.is_active:
            return False

        schedule = db.query(CreditResetSchedule).filter(
            CreditResetSchedule.subscription_id == subscription.id
        ).first()

        if not schedule:
            return True  # Never reset before

        # Safely handle timezone-naive datetimes from older data
        next_reset = schedule.next_reset_at
        if next_reset and next_reset.tzinfo is None:
            next_reset = next_reset.replace(tzinfo=timezone.utc)
        
        return datetime.now(timezone.utc) > next_reset

    @staticmethod
    def reset_monthly_credits(user_id: str, db: Session) -> int:
        """
        Resets usage_count to 0 for a monthly cycle on annual subscriptions.
        Called by APScheduler daily at 2 AM UTC, or on-demand via GET /payment/subscription.

        Returns:
            usage_limit (fresh credit allowance) after reset

        Raises:
            HTTPException 404: Subscription not found
        """
        subscription = db.query(Subscription).filter(
            Subscription.user_id == user_id
        ).with_for_update().first()

        if not subscription:
            logger.warning(f"Reset failed: subscription not found for {user_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No subscription found"
            )

        if subscription.billing_cycle != BillingCycle.annual or not subscription.is_active:
            logger.debug(f"Skipping reset for {user_id}: not active annual plan")
            return subscription.usage_limit

        balance_before = subscription.usage_count
        subscription.usage_count = 0
        subscription.updated_at = datetime.now(timezone.utc)

        ledger = CreditLedger(
            id=str(uuid4()),
            user_id=str(user_id),
            subscription_id=str(subscription.id),
            operation_type="RESET",
            amount=0,
            balance_before=balance_before,
            balance_after=0,
            reason="monthly_reset_annual_plan",
            extra_data={
                "subscription_plan": subscription.plan.value,
                "credits_per_month": subscription.usage_limit,
                "reset_type": "monthly"
            }
        )

        schedule = db.query(CreditResetSchedule).filter(
            CreditResetSchedule.subscription_id == subscription.id
        ).with_for_update().first()

        if not schedule:
            schedule = CreditResetSchedule(
                id=str(uuid4()),
                subscription_id=subscription.id,
                last_reset_at=datetime.now(timezone.utc),
                next_reset_at=datetime.now(timezone.utc) + timedelta(days=30),
                reset_count=1,
                credits_per_reset=subscription.usage_limit,
                is_active=True
            )
            db.add(schedule)
        else:
            schedule.last_reset_at = datetime.now(timezone.utc)
            schedule.next_reset_at = datetime.now(timezone.utc) + timedelta(days=30)
            schedule.reset_count += 1

        db.add(ledger)
        db.commit()
        cache_delete(CacheKeys.user_subscription(str(user_id)))

        logger.info(
            "Monthly credits reset successfully",
            extra={
                "user_id": str(user_id),
                "credits_per_month": subscription.usage_limit,
                "balance_before": balance_before,
                "next_reset": schedule.next_reset_at.isoformat(),
                "total_resets": schedule.reset_count
            }
        )

        return subscription.usage_limit

    # -------------------------------------------------------------------------
    # ADD BONUS CREDITS
    # -------------------------------------------------------------------------

    @staticmethod
    def add_credits(user_id: str, amount: int, reason: str, db: Session) -> int:
        """
        Add bonus credits (promo codes, refunds, admin adjustments).
        Logs to CreditLedger but does not modify usage_count directly.

        Returns:
            Current balance (usage_count) after the log entry. -1 for unlimited plans.

        Raises:
            HTTPException 404: Subscription not found
        """
        subscription = db.query(Subscription).filter(
            Subscription.user_id == user_id
        ).with_for_update().first()

        if not subscription:
            logger.warning(f"Add failed: subscription not found for {user_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No subscription found"
            )

        if subscription.usage_limit is None:
            return -1  # Unlimited plan

        balance_before = subscription.usage_count

        ledger = CreditLedger(
            id=str(uuid4()),
            user_id=str(user_id),
            subscription_id=str(subscription.id),
            operation_type="ADD",
            amount=amount,
            balance_before=balance_before,
            balance_after=balance_before,
            reason=reason,
            extra_data={
                "subscription_plan": subscription.plan.value,
                "bonus_type": "promotional"
            }
        )

        db.add(ledger)
        db.commit()
        cache_delete(CacheKeys.user_subscription(str(user_id)))

        logger.info("Bonus credits added",
                    extra={"user_id": str(user_id), "amount": amount, "reason": reason})

        return balance_before

    # -------------------------------------------------------------------------
    # QUERY METHODS
    # -------------------------------------------------------------------------

    @staticmethod
    def get_credit_balance(user_id: str, db: Session) -> dict:
        """Returns current credit balance info. No locking needed."""
        subscription = db.query(Subscription).filter(
            Subscription.user_id == user_id
        ).first()

        if not subscription:
            return {"user_id": str(user_id), "balance": 0, "limit": 0,
                    "remaining": 0, "plan": None, "billing_cycle": None}

        limit = subscription.usage_limit if subscription.usage_limit else -1
        remaining = (limit - subscription.usage_count) if limit != -1 else -1

        return {
            "user_id": str(user_id),
            "balance": subscription.usage_count,
            "limit": limit,
            "remaining": remaining,
            "plan": subscription.plan.value,
            "billing_cycle": subscription.billing_cycle.value,
            "updated_at": subscription.updated_at.isoformat() if subscription.updated_at else None
        }

    @staticmethod
    def get_credit_history(user_id: str, db: Session, limit: int = 100) -> list:
        """Returns audit trail of credit transactions, most recent first."""
        entries = db.query(CreditLedger).filter(
            CreditLedger.user_id == user_id
        ).order_by(CreditLedger.created_at.desc()).limit(limit).all()

        return [
            {
                "id": entry.id,
                "operation_type": entry.operation_type,
                "amount": entry.amount,
                "balance_before": entry.balance_before,
                "balance_after": entry.balance_after,
                "reason": entry.reason,
                "created_at": entry.created_at.isoformat(),
                "metadata": entry.extra_data
            }
            for entry in entries
        ]

    # -------------------------------------------------------------------------
    # BULK RESET JOB (APScheduler — daily at 2 AM UTC)
    # -------------------------------------------------------------------------

    @staticmethod
    def check_and_reset_all_annual_subscriptions(db: Session) -> dict:
        """
        Scans all active annual subscriptions and resets credits where due.
        Called daily by APScheduler at 2 AM UTC.

        Returns:
            Dict with total_checked, reset_count, skipped_count, failed_count
        """
        try:
            annual_subs = db.query(Subscription).filter(
                Subscription.billing_cycle == BillingCycle.annual,
                Subscription.is_active == True
            ).all()

            reset_count = skipped_count = failed_count = 0

            logger.info("Monthly reset job started",
                        extra={"total_subscriptions": len(annual_subs)})

            for sub in annual_subs:
                try:
                    if CreditService.should_reset_monthly(sub, db):
                        CreditService.reset_monthly_credits(str(sub.user_id), db)
                        reset_count += 1
                    else:
                        skipped_count += 1
                except Exception as e:
                    logger.error(
                        "Failed to reset credits for subscription",
                        extra={"subscription_id": str(sub.id), "user_id": str(sub.user_id), "error": str(e)},
                        exc_info=True
                    )
                    failed_count += 1  # Continue with next — don't crash the whole job

            result = {
                "total_checked": len(annual_subs),
                "reset_count": reset_count,
                "skipped_count": skipped_count,
                "failed_count": failed_count
            }

            logger.info("Monthly reset job completed", extra=result)
            return result

        except Exception as e:
            logger.error("Monthly reset job failed", extra={"error": str(e)}, exc_info=True)
            raise