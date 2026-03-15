"""
✅ PRODUCTION-READY Subscription Service - NextGenAI Pricing v2

Updated features:
- Removed free plan completely
- Added starter/business monthly + annual billing
- 20% annual discount for all plans
- Proper billing cycle tracking

Key principles:
1. Always use row locking (with_for_update) for writes
2. Use timezone-aware datetime.now(timezone.utc)
3. No optional db parameters - require explicit passing
4. Wrap Stripe + DB operations in try/except for atomicity
5. Use config for all credit/pricing values (no hardcoding)
6. Single source of truth for pricing in config.py
"""

import uuid
import logging
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from typing import Optional, Dict, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi import HTTPException, Depends, status
import stripe

from app.models.user import User
from app.models.subscription import Subscription
from app.models.enums import SubscriptionPlan, BillingCycle
from app.database import get_db
from app.utils.security import get_current_user
from app.core.config import settings

stripe.api_key = settings.STRIPE_SECRET_KEY
logger = logging.getLogger(__name__)


class SubscriptionService:
    """
    Core subscription management service for NextGenAI.
    
    Handles:
    - Plan pricing and calculation
    - Billing cycle management
    - Enterprise dynamic pricing
    - Stripe integration
    - Usage enforcement
    """
    
    # =========================================================
    # PRICING HELPERS
    # =========================================================
    
    @staticmethod
    def get_plan_credits(plan: str) -> int:
        """
        Get monthly credit allocation for a plan.

        Args:
            plan: Plan name ("starter" or "business")

        Returns:
            Monthly credit limit

        Raises:
            HTTPException if plan not found
        """
        credits = settings.PLAN_CREDITS.get(plan)
        if credits is None:
            logger.error(f"Invalid plan: {plan}")
            raise HTTPException(status_code=400, detail=f"Invalid plan: {plan}")
        return credits
    
    @staticmethod
    def get_allowed_billing_cycles(plan: str) -> List[str]:
        """
        Get allowed billing cycles for a plan.
        
        Args:
            plan: Plan name ("starter", "business", "enterprise")
            
        Returns:
            List of allowed billing cycles (["monthly"] or ["monthly", "annual"] or ["annual"])
            
        Raises:
            HTTPException if plan not found
        """
        cycles = settings.ALLOWED_BILLING_CYCLES.get(plan)
        if cycles is None:
            raise HTTPException(status_code=400, detail=f"Invalid plan: {plan}")
        return cycles
    
    @staticmethod
    def get_plan_price(plan: str, billing_cycle: str = "monthly") -> float:
        """
        Get price for a plan and billing cycle.
        
        Args:
            plan: "starter" or "business"
            billing_cycle: "monthly" or "annual"
            
        Returns:
            Price in USD
            
        Raises:
            HTTPException if plan/cycle not found
        """
        try:
            return settings.get_plan_price(plan, billing_cycle)
        except ValueError as e:
            logger.error(f"Price lookup failed: {str(e)}")
            raise HTTPException(status_code=400, detail=str(e))
    
    @staticmethod
    def get_stripe_price_id(plan: str, billing_cycle: str = "monthly") -> str:
        """
        Get Stripe price ID for a plan and billing cycle.

        Args:
            plan: "starter" or "business"
            billing_cycle: "monthly" or "annual"

        Returns:
            Stripe price ID

        Raises:
            HTTPException if price ID not configured
        """
        try:
            price_id = settings.get_stripe_price_id(plan, billing_cycle)
            if not price_id:
                logger.error(f"Stripe price ID not configured: {plan}/{billing_cycle}")
                raise HTTPException(
                    status_code=500,
                    detail=f"Plan {plan} not configured in Stripe"
                )
            return price_id
        except ValueError as e:
            logger.error(f"Stripe price ID lookup failed: {str(e)}")
            raise HTTPException(status_code=400, detail=str(e))
    
    # =========================================================
    # PLAN & PRICING INFORMATION
    # =========================================================
    
    @staticmethod
    def get_available_plans(current_user: User) -> Dict:
        """
        Get all available subscription plans with pricing.
        
        Returns formatted plan information showing monthly and annual options.
        
        Args:
            current_user: Authenticated user
            
        Returns:
            Dict with all available plans and pricing
        """
        try:
            current_plan = current_user.subscription.plan if current_user.subscription else None

            plans = {
                "starter": {
                    "name": "Starter",
                    "description": "Perfect for individuals and small teams",
                    "credits_per_month": settings.PLAN_CREDITS["starter"],
                    "features": [
                        "100 credits per month",
                        "Access to all AI tools",
                        "Access to all AI agents",
                        "Email support"
                    ],
                    "pricing": {
                        "monthly": {
                            "price": settings.get_plan_price("starter", "monthly"),
                            "billing_cycle": "monthly",
                            "renewal_period": "30 days"
                        },
                        "annual": {
                            "price": settings.get_plan_price("starter", "annual"),
                            "billing_cycle": "annual",
                            "renewal_period": "365 days",
                            "discount_percentage": settings.ANNUAL_DISCOUNT_PERCENTAGE,
                            "savings": round(
                                settings.get_plan_price("starter", "monthly") * 12 *
                                (settings.ANNUAL_DISCOUNT_PERCENTAGE / 100),
                                2
                            )
                        }
                    },
                    "is_current": current_plan == SubscriptionPlan.starter
                },
                "business": {
                    "name": "Business",
                    "description": "For growing businesses with advanced needs",
                    "credits_per_month": settings.PLAN_CREDITS["business"],
                    "features": [
                        "500 credits per month",
                        "Access to all AI tools",
                        "Access to all AI agents",
                        "Priority support"
                    ],
                    "pricing": {
                        "monthly": {
                            "price": settings.get_plan_price("business", "monthly"),
                            "billing_cycle": "monthly",
                            "renewal_period": "30 days"
                        },
                        "annual": {
                            "price": settings.get_plan_price("business", "annual"),
                            "billing_cycle": "annual",
                            "renewal_period": "365 days",
                            "discount_percentage": settings.ANNUAL_DISCOUNT_PERCENTAGE,
                            "savings": round(
                                settings.get_plan_price("business", "monthly") * 12 *
                                (settings.ANNUAL_DISCOUNT_PERCENTAGE / 100),
                                2
                            )
                        }
                    },
                    "is_current": current_plan == SubscriptionPlan.business
                },
                "custom_automation": {
                    "name": "Custom Business Automation",
                    "description": "Tailored AI automation solution for your business",
                    "credits_per_month": "Custom",
                    "features": [
                        "Custom AI system designed for your business",
                        "Full automation workflow",
                        "Dedicated account manager",
                        "Custom integrations",
                        "Priority support"
                    ],
                    "pricing": {
                        "note": "Custom pricing based on your business needs",
                        "contact": "Submit an application and our team will send you a tailored proposal"
                    },
                    "is_current": False
                }
            }
            
            logger.info(
                f"Available plans retrieved",
                extra={"user_id": str(current_user.id), "current_plan": current_plan}
            )
            
            return plans
        
        except Exception as e:
            logger.error(
                f"Error retrieving available plans",
                extra={"error": str(e)},
                exc_info=True
            )
            raise HTTPException(status_code=500, detail="Error retrieving plans")
    
    # =========================================================
    # USAGE ENFORCEMENT
    # =========================================================
    
    @staticmethod
    def check_usage(user: User, required_credits: int = 1):
        """
        Verify user's subscription is active and within usage limits.
        
        Checks:
        1. User has a subscription
        2. Subscription is active
        3. User has enough credits remaining this month
        
        Args:
            user: User to check
            required_credits: Number of credits needed (default 1)
        
        Raises:
            HTTPException if subscription invalid, inactive, or over limit
        """
        sub = user.subscription
        if not sub:
            logger.warning(f"No subscription found for user {user.id}")
            raise HTTPException(status_code=403, detail="No subscription found")
        
        if not sub.is_active:
            logger.warning(f"Inactive subscription for user {user.id}")
            raise HTTPException(status_code=403, detail="Subscription inactive")
        
        remaining = sub.usage_limit - sub.usage_count
        if remaining < required_credits:
            logger.warning(
                f"Insufficient credits for user {user.id}",
                extra={"required": required_credits, "remaining": remaining}
            )
            raise HTTPException(
                status_code=403,
                detail=f"Insufficient credits. Required: {required_credits}, Remaining: {remaining}"
            )
        
        # Check if subscription is expired
        if sub.renewal_date and sub.renewal_date < datetime.now(timezone.utc):
            logger.error(f"Subscription expired for user {user.id}")
            raise HTTPException(status_code=403, detail="Subscription expired")
    
    # =========================================================
    # SUBSCRIPTION CREATION (AFTER STRIPE CHECKOUT)
    # =========================================================
    
    @staticmethod
    def create_subscription(
        db: Session,
        user: User,
        plan: str,
        billing_cycle: str,
        stripe_customer_id: str,
        stripe_subscription_id: str,
        stripe_price_id: str,
        price_paid: float,
        custom_credits: Optional[int] = None
    ) -> Subscription:
        """
        Create or update a subscription after successful Stripe payment.
        
        Called from webhook handler after Stripe confirms payment.
        
        Args:
            db: Database session
            user: User object
            plan: "starter", "business", or "enterprise"
            billing_cycle: "monthly" or "annual"
            stripe_customer_id: Stripe customer ID
            stripe_subscription_id: Stripe subscription ID
            stripe_price_id: Stripe price ID used
            price_paid: Actual price paid (snapshot at purchase time)
            custom_credits: For enterprise only (3000-10000)
            
        Returns:
            Created/updated Subscription object
        """
        try:
            # Validate plan
            if plan not in [p.value for p in SubscriptionPlan]:
                raise ValueError(f"Invalid plan: {plan}")

            # Validate billing cycle
            allowed_cycles = settings.ALLOWED_BILLING_CYCLES.get(plan, [])
            if billing_cycle not in allowed_cycles:
                raise ValueError(f"Invalid billing cycle {billing_cycle} for plan {plan}")

            # Calculate usage limit
            usage_limit = settings.PLAN_CREDITS[plan]

            # Calculate renewal date
            renewal_days = 365 if billing_cycle == "annual" else 30
            renewal_date = datetime.now(timezone.utc) + timedelta(days=renewal_days)
            
            # Check if user already has subscription
            subscription = db.query(Subscription).filter(
                Subscription.user_id == user.id
            ).with_for_update().first()
            
            if subscription:
                # Update existing subscription
                subscription.plan = SubscriptionPlan(plan)
                subscription.usage_limit = usage_limit
                subscription.usage_count = 0
                subscription.custom_credits = custom_credits
                subscription.billing_cycle = BillingCycle(billing_cycle)
                subscription.stripe_customer_id = stripe_customer_id
                subscription.stripe_subscription_id = stripe_subscription_id
                subscription.stripe_price_id = stripe_price_id
                subscription.price_paid = Decimal(str(price_paid))
                subscription.discount_percentage = settings.ANNUAL_DISCOUNT_PERCENTAGE if billing_cycle == "annual" else 0
                subscription.renewal_date = renewal_date
                subscription.next_billing_date = renewal_date
                subscription.is_active = True
                subscription.payment_status = "succeeded"
                subscription.auto_renew = True
                subscription.cancel_at_period_end = False
                subscription.last_payment_date = datetime.now(timezone.utc)
                
                logger.info(
                    f"Subscription updated",
                    extra={
                        "user_id": str(user.id),
                        "plan": plan,
                        "billing_cycle": billing_cycle,
                        "renewal_date": renewal_date.isoformat()
                    }
                )
            else:
                # Create new subscription
                subscription = Subscription(
                    id=uuid.uuid4(),
                    user_id=user.id,
                    plan=SubscriptionPlan(plan),
                    usage_limit=usage_limit,
                    usage_count=0,
                    custom_credits=custom_credits,
                    billing_cycle=BillingCycle(billing_cycle),
                    stripe_customer_id=stripe_customer_id,
                    stripe_subscription_id=stripe_subscription_id,
                    stripe_price_id=stripe_price_id,
                    price_paid=Decimal(str(price_paid)),
                    discount_percentage=settings.ANNUAL_DISCOUNT_PERCENTAGE if billing_cycle == "annual" else 0,
                    renewal_date=renewal_date,
                    next_billing_date=renewal_date,
                    is_active=True,
                    payment_status="succeeded",
                    auto_renew=True,
                    cancel_at_period_end=False,
                    last_payment_date=datetime.now(timezone.utc)
                )
                db.add(subscription)
                
                logger.info(
                    f"Subscription created",
                    extra={
                        "user_id": str(user.id),
                        "plan": plan,
                        "billing_cycle": billing_cycle,
                        "renewal_date": renewal_date.isoformat()
                    }
                )
            
            db.commit()
            db.refresh(subscription)
            
            return subscription
        
        except Exception as e:
            db.rollback()
            logger.error(
                f"Failed to create subscription",
                extra={
                    "user_id": str(user.id),
                    "error": str(e)
                },
                exc_info=True
            )
            raise
    
    # =========================================================
    # USAGE TRACKING (DEDUCT CREDITS)
    # =========================================================
    
    @staticmethod
    def deduct_credits(db: Session, user: User, amount: int) -> int:
        """
        Deduct credits from user's subscription (atomically with row locking).
        
        Called when user uses a tool and needs to deduct credits.
        Uses pessimistic locking to prevent race conditions.
        
        Args:
            db: Database session
            user: User object
            amount: Number of credits to deduct
            
        Returns:
            Remaining credits after deduction
            
        Raises:
            HTTPException if insufficient credits or no subscription
        """
        # First check without lock
        sub = user.subscription
        if not sub:
            raise HTTPException(status_code=403, detail="No subscription found")
        
        # Acquire lock and check again
        subscription = db.query(Subscription).filter(
            Subscription.user_id == user.id
        ).with_for_update().first()
        
        if not subscription:
            raise HTTPException(status_code=403, detail="No subscription found")
        
        remaining = subscription.usage_limit - subscription.usage_count
        if remaining < amount:
            raise HTTPException(
                status_code=403,
                detail=f"Insufficient credits. Required: {amount}, Remaining: {remaining}"
            )
        
        # Deduct credits
        subscription.usage_count += amount
        db.commit()
        
        logger.info(
            f"Credits deducted",
            extra={
                "user_id": str(user.id),
                "amount": amount,
                "remaining": remaining - amount
            }
        )
        
        return remaining - amount
    
    # =========================================================
    # SUBSCRIPTION INFO
    # =========================================================
    
    @staticmethod
    def get_subscription_info(user: User) -> Dict:
        """
        Get user's subscription information.
        
        Args:
            user: User object
            
        Returns:
            Dict with subscription details
        """
        if not user.subscription:
            return {"plan": None, "status": "no_subscription"}
        
        sub = user.subscription
        remaining = sub.usage_limit - sub.usage_count
        
        return {
            "plan": sub.plan.value,
            "billing_cycle": sub.billing_cycle.value,
            "credits_per_month": sub.usage_limit,
            "credits_used": sub.usage_count,
            "credits_remaining": remaining,
            "is_active": sub.is_active,
            "renewal_date": sub.renewal_date.isoformat() if sub.renewal_date else None,
            "price_paid": float(sub.price_paid) if sub.price_paid else None,
            "discount_percentage": sub.discount_percentage,
            "auto_renew": sub.auto_renew,
            "payment_status": sub.payment_status
        }