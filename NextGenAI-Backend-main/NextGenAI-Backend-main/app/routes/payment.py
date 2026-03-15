from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
import stripe
import logging
from datetime import datetime, timezone, timedelta
from uuid import uuid4
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.database import get_db
from app.models.user import User
from app.models.subscription import Subscription
from app.models.enums import SubscriptionPlan, BillingCycle
from app.services.subscription_service import SubscriptionService
from app.services.credit_service import CreditService
from app.services.stripe_webhook_service import StripeWebhookService
from app.services.promo_code_service import PromoCodeService
from app.schemas.promo_code import PromoCodeCreate  # used for validation/typing
from app.utils.security import get_current_user
from app.core.config import settings

router = APIRouter(prefix="/payment", tags=["Payment"])
logger = logging.getLogger(__name__)
stripe.api_key = settings.STRIPE_SECRET_KEY
limiter = Limiter(key_func=get_remote_address)


# =========================================================
# ENDPOINT 1: GET AVAILABLE PLANS
# =========================================================

@router.get("/plans", status_code=status.HTTP_200_OK)
@limiter.limit("20/minute")
def get_plans(
    request: Request,
    current_user: User = Depends(get_current_user)
):
    """Get all available subscription plans with pricing"""
    try:
        plans = SubscriptionService.get_available_plans(current_user)
        logger.info("Plans retrieved", extra={"user_id": str(current_user.id)})
        return {"status": "success", "data": plans}
    except Exception as e:
        logger.error("Error retrieving plans", extra={"user_id": str(current_user.id), "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Error retrieving subscription plans")


# =========================================================
# ENDPOINT X: GET AVAILABLE PROMO CODES
# =========================================================

@router.get("/promo/available", status_code=status.HTTP_200_OK)
@limiter.limit("20/minute")
def get_available_promo_codes(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all active promo codes a user can redeem."""
    from app.models.promo_code import PromoCode

    promos = db.query(PromoCode).filter(PromoCode.is_active == True).all()
    valid_promos = [p for p in promos if p.is_valid()]

    return {
        "status": "success",
        "data": [
            {
                "code": p.code,
                "credit_amount": p.credit_amount,
                "description": p.description,
                "expires_at": p.expires_at.isoformat() if p.expires_at else None,
            }
            for p in valid_promos
        ],
    }


# =========================================================
# ENDPOINT X: REDEEM PROMO CODE
# =========================================================

@router.post("/promo/redeem", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
def redeem_promo_code(
    request: Request,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Redeem a promo code and grant the configured credits.

    Request body:
    { "code": "PROMO123" }
    """
    code = payload.get("code", "").strip()
    if not code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Promo code is required"
        )

    try:
        promo_sub = PromoCodeService.redeem_promo_code(db, str(current_user.id), code, current_user)
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Promo code redemption failed", extra={"user_id": str(current_user.id), "code": code, "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to redeem promo code")

    return {
        "status": "success",
        "promo_id": str(promo_sub.promo_code_id),
        "credits": promo_sub.usage_limit,
        "remaining": promo_sub.usage_limit - promo_sub.usage_count,
        "expires_at": promo_sub.expires_at.isoformat() if promo_sub.expires_at else None,
    }


# =========================================================
# ENDPOINT 2: CREATE CHECKOUT SESSION
# =========================================================

@router.post("/checkout", status_code=status.HTTP_200_OK)
@limiter.limit("5/minute")
def create_checkout_session(
    request: Request,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create subscription (pending) then Stripe checkout session.

    Flow:
    1. Validate inputs
    2. Delete any stale pending subscription for this user
    3. Create or reuse Stripe customer
    4. Build Stripe line_items:
       - Enterprise: price_data with dynamic amount (no pre-configured price ID)
       - Starter/Business: pre-configured recurring Stripe price ID
    5. Create Subscription row (is_active=False, payment_status=pending)
    6. Create Stripe checkout session
    7. Return checkout URL

    Request body:
    {
        "plan": "starter|business|enterprise",
        "billing_cycle": "monthly|annual",
        "custom_credits": 3000-10000  (enterprise only)
    }
    """
    try:
        plan = payload.get("plan", "").lower()
        billing_cycle = payload.get("billing_cycle", "monthly").lower()

        # ----------------------------------------
        # VALIDATION
        # ----------------------------------------

        valid_plans = ["starter", "business"]
        if plan not in valid_plans:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid plan. Must be one of: {', '.join(valid_plans)}"
            )

        allowed_cycles = settings.ALLOWED_BILLING_CYCLES.get(plan, [])
        if billing_cycle not in allowed_cycles:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid billing cycle '{billing_cycle}' for plan '{plan}'. Allowed: {', '.join(allowed_cycles)}"
            )

        # ----------------------------------------
        # PRICING
        # ----------------------------------------

        try:
            price = SubscriptionService.get_plan_price(plan, billing_cycle)
            amount_cents = int(price * 100)
            display_price = price
            usage_limit = settings.PLAN_CREDITS.get(plan)
            discount_percentage = 20 if billing_cycle == "annual" else 0
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Price lookup failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error calculating price"
            )

        # ----------------------------------------
        # CLEAN UP STALE PENDING SUBSCRIPTION
        #
        # If the user abandoned a previous checkout without paying, delete that
        # pending row so we can insert a fresh one. We NEVER touch active
        # (paid) subscriptions here.
        #
        # After deleting we call db.expire(current_user) to clear SQLAlchemy's
        # identity map. Without this, current_user.subscription would still
        # return the just-deleted object for the rest of this request, causing
        # an IntegrityError on the new insert (user_id unique constraint).
        # ----------------------------------------

        if current_user.subscription:
            existing = current_user.subscription
            if not existing.is_active and existing.payment_status == "pending":
                logger.info(
                    "Deleting stale pending subscription",
                    extra={"user_id": str(current_user.id), "subscription_id": str(existing.id)}
                )
                db.delete(existing)
                db.commit()
                db.expire(current_user)  # ← BUG 2 FIX: force SQLAlchemy to re-query on next access

        # ----------------------------------------
        # CREATE OR REUSE STRIPE CUSTOMER
        #
        # Access current_user.subscription again — SQLAlchemy will re-query
        # from DB because we called expire() above.
        # ----------------------------------------

        stripe_customer_id = None

        if current_user.subscription and current_user.subscription.stripe_customer_id:
            stripe_customer_id = current_user.subscription.stripe_customer_id
        else:
            try:
                customer = stripe.Customer.create(
                    email=current_user.email,
                    name=current_user.username,
                    metadata={"user_id": str(current_user.id)}
                )
                stripe_customer_id = customer.id
                logger.info(
                    "Stripe customer created",
                    extra={"user_id": str(current_user.id), "customer_id": customer.id}
                )
            except stripe.error.StripeError as e:
                logger.error(f"Failed to create Stripe customer: {str(e)}")
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to create payment customer"
                )

        # ----------------------------------------
        # BUILD STRIPE LINE ITEMS
        #
        # BUG 1 FIX: Enterprise has no pre-configured Stripe price ID.
        # Pricing is dynamic (credits × rate × 12 months × 0.8 discount).
        # We MUST use price_data with a computed unit_amount — passing an empty
        # or None price ID causes Stripe to reject the request immediately.
        #
        # Starter and Business use pre-configured annual/monthly price IDs
        # from settings which Stripe already knows about.
        # ----------------------------------------

        stripe_price_id = SubscriptionService.get_stripe_price_id(plan, billing_cycle)
        line_items = [{"price": stripe_price_id, "quantity": 1}]

        # ----------------------------------------
        # CREATE PENDING SUBSCRIPTION
        # ----------------------------------------

        subscription = Subscription(
            id=str(uuid4()),
            user_id=str(current_user.id),
            plan=SubscriptionPlan[plan],
            billing_cycle=BillingCycle[billing_cycle],
            usage_limit=usage_limit,
            usage_count=0,
            is_active=False,
            payment_status="pending",
            price_paid=display_price,
            discount_percentage=discount_percentage,
            custom_credits=None,
            stripe_customer_id=stripe_customer_id,
            stripe_price_id=stripe_price_id,
        )

        db.add(subscription)
        db.commit()
        db.refresh(subscription)

        logger.info(
            "Subscription created (pending payment)",
            extra={
                "user_id": str(current_user.id),
                "subscription_id": str(subscription.id),
                "plan": plan,
                "billing_cycle": billing_cycle,
            }
        )

        # ----------------------------------------
        # CREATE STRIPE CHECKOUT SESSION
        #
        # If this fails, roll back the pending subscription so the user is not
        # left with a dangling row they can never pay for.
        # ----------------------------------------

        try:
            session = stripe.checkout.Session.create(
                customer=stripe_customer_id,
                payment_method_types=["card"],
                mode="subscription",
                line_items=line_items,
                success_url=f"{settings.FRONTEND_URL}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{settings.FRONTEND_URL}/subscription/cancel",
                metadata={
                    "user_id": str(current_user.id),
                    "subscription_id": str(subscription.id),
                    "plan": plan,
                    "billing_cycle": billing_cycle,
                }
            )

            logger.info(
                "Stripe checkout session created",
                extra={
                    "user_id": str(current_user.id),
                    "session_id": session.id,
                    "subscription_id": str(subscription.id),
                    "plan": plan,
                }
            )

        except stripe.error.StripeError as e:
            logger.error(f"Stripe session creation failed — rolling back subscription: {str(e)}")
            db.delete(subscription)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to create checkout session"
            )

        return {
            "status": "success",
            "checkout_url": session.url,
            "session_id": session.id,
            "subscription_id": str(subscription.id),
            "plan": plan,
            "billing_cycle": billing_cycle,
            "amount": display_price,
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Checkout failed: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Checkout failed")


# =========================================================
# ENDPOINT 3: PAYMENT SUCCESS
# =========================================================

@router.get("/success", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
def payment_success(
    request: Request,
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    User redirected here after Stripe payment.
    Verifies payment with Stripe and returns current subscription state.
    The webhook activates the subscription asynchronously — this confirms
    that Stripe received the payment.
    """
    try:
        logger.info(f"Payment success callback: {session_id}")

        session = stripe.checkout.Session.retrieve(session_id)

        if not session or session.payment_status != "paid":
            logger.warning(f"Payment not completed: {session_id}")
            raise HTTPException(status_code=400, detail="Payment not completed")

        logger.info("Payment verified", extra={"user_id": str(current_user.id), "session_id": session_id})

        return {
            "status": "success",
            "message": "Payment confirmed. Subscription will be activated shortly.",
            "subscription": SubscriptionService.get_subscription_info(current_user),
        }

    except HTTPException:
        raise
    except stripe.error.InvalidRequestError:
        logger.error(f"Invalid session: {session_id}")
        raise HTTPException(status_code=400, detail="Invalid session ID")
    except stripe.error.StripeError as e:
        logger.error(f"Stripe error: {str(e)}")
        raise HTTPException(status_code=500, detail="Payment verification failed")
    except Exception as e:
        logger.error(f"Payment success handler failed: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Processing failed")


# =========================================================
# ENDPOINT 4: PAYMENT CANCEL
# =========================================================

@router.get("/cancel", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
def payment_cancel(
    request: Request,
    current_user: User = Depends(get_current_user)
):
    """User cancelled payment"""
    logger.info(f"Payment cancelled by user: {current_user.id}")
    return {
        "status": "cancelled",
        "message": "Payment was cancelled. Try again or contact support.",
    }


# =========================================================
# ENDPOINT 5: VERIFY PAYMENT
# =========================================================

@router.get("/verify-payment", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
def verify_payment(
    request: Request,
    session_id: str,
    current_user: User = Depends(get_current_user)
):
    """Verify payment status directly with Stripe"""
    try:
        session = stripe.checkout.Session.retrieve(session_id)

        if not session:
            raise HTTPException(status_code=400, detail="Invalid session ID")

        logger.info(
            "Payment verified",
            extra={"user_id": str(current_user.id), "session_id": session_id, "payment_status": session.payment_status}
        )

        return {
            "status": "success",
            "payment_status": session.payment_status,
            "session_id": session_id,
        }

    except stripe.error.InvalidRequestError:
        raise HTTPException(status_code=400, detail="Invalid session ID")
    except stripe.error.StripeError as e:
        logger.error(f"Stripe error: {str(e)}")
        raise HTTPException(status_code=500, detail="Error verifying payment")


# =========================================================
# ENDPOINT 6: GET SUBSCRIPTION
# =========================================================

@router.get("/subscription", status_code=status.HTTP_200_OK)
@limiter.limit("20/minute")
def get_subscription(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get current subscription with monthly reset check"""
    try:
        sub = current_user.subscription

        if sub and sub.billing_cycle == BillingCycle.annual:
            if CreditService.should_reset_monthly(sub, db):
                CreditService.reset_monthly_credits(str(current_user.id), db)
                db.refresh(sub)
                logger.info(f"Auto-reset credits for: {current_user.id}")

        return {"status": "success", "data": SubscriptionService.get_subscription_info(current_user)}

    except Exception as e:
        logger.error("Error retrieving subscription", extra={"user_id": str(current_user.id), "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Error retrieving subscription")


# =========================================================
# ENDPOINT 7: CANCEL SUBSCRIPTION
# =========================================================

@router.post("/cancel-subscription", status_code=status.HTTP_200_OK)
@limiter.limit("3/minute")
def cancel_subscription(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cancel subscription at period end"""
    try:
        sub = current_user.subscription

        if not sub or not sub.stripe_subscription_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active subscription found")

        if sub.cancel_at_period_end:
            return {
                "status": "success",
                "message": "Subscription already scheduled for cancellation",
                "renewal_date": sub.renewal_date.isoformat() if sub.renewal_date else None,
            }

        stripe.Subscription.modify(sub.stripe_subscription_id, cancel_at_period_end=True)

        sub.cancel_at_period_end = True
        db.commit()

        logger.info("Subscription cancellation scheduled", extra={"user_id": str(current_user.id)})

        return {
            "status": "success",
            "message": "Subscription scheduled for cancellation at period end",
            "renewal_date": sub.renewal_date.isoformat() if sub.renewal_date else None,
        }

    except stripe.error.StripeError as e:
        logger.error(f"Stripe error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to cancel subscription")
    except Exception as e:
        logger.error(f"Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Unexpected error")


# =========================================================
# ENDPOINT 8: STRIPE WEBHOOK HANDLER
# =========================================================

@router.post("/webhook", status_code=status.HTTP_200_OK)
@limiter.limit("100/minute")
async def stripe_webhook(request: Request, db: Session = Depends(get_db)):
    """Handle Stripe webhook events"""
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, settings.STRIPE_WEBHOOK_SECRET)
    except ValueError:
        logger.error("Invalid Stripe webhook payload")
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        logger.error("Invalid Stripe webhook signature")
        raise HTTPException(status_code=400, detail="Invalid signature")

    try:
        StripeWebhookService.handle_webhook(event, db)
        logger.info(f"Webhook processed: {event['type']}")
        return {"status": "success", "event_id": event["id"]}
    except Exception as e:
        logger.error(
            "Webhook processing failed",
            extra={"event_id": event.get("id"), "error": str(e)},
            exc_info=True
        )
        return {"status": "error", "event_id": event["id"]}


# =========================================================
# ENDPOINT: CUSTOM BUSINESS AUTOMATION APPLICATION
# =========================================================

@router.post("/custom-automation", status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def submit_custom_automation(
    request: Request,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Submit a Custom Business Automation application.

    This is NOT a subscription. The user fills out a form describing
    their business and automation needs. The internal team reviews it
    and sends a tailored proposal.

    Request body:
    {
        "business_name": "Acme Corp",
        "industry": "E-commerce",
        "company_size": "11-50",
        "revenue_range": "$100k-$500k",
        "current_software_stack": "Shopify, HubSpot, Slack",
        "automation_goals": "Automate customer support and order processing",
        "contact_name": "John Doe",
        "contact_email": "john@acme.com",
        "contact_phone": "+1234567890"
    }
    """
    from app.models.custom_automation import CustomAutomation

    # Basic required field validation
    required_fields = ["business_name", "industry", "automation_goals", "contact_email"]
    missing = [f for f in required_fields if not payload.get(f)]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required fields: {', '.join(missing)}"
        )

    try:
        application = CustomAutomation(
            id=str(uuid4()),
            user_id=str(current_user.id),
            business_name=payload.get("business_name"),
            industry=payload.get("industry"),
            company_size=payload.get("company_size"),
            revenue_range=payload.get("revenue_range"),
            current_software_stack=payload.get("current_software_stack"),
            automation_goals=payload.get("automation_goals"),
            contact_name=payload.get("contact_name"),
            contact_email=payload.get("contact_email"),
            contact_phone=payload.get("contact_phone"),
        )

        db.add(application)
        db.commit()
        db.refresh(application)

        logger.info(
            "Custom automation application submitted",
            extra={"user_id": str(current_user.id), "application_id": str(application.id)}
        )

        return {
            "status": "success",
            "message": "Your application has been received. Our team will review it and send you a tailored proposal shortly.",
            "application_id": str(application.id),
        }

    except Exception as e:
        logger.error("Custom automation submission failed", extra={"user_id": str(current_user.id), "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to submit application")


# =========================================================
# HEALTH CHECK
# =========================================================

@router.get("/health", status_code=status.HTTP_200_OK)
@limiter.limit("60/minute")
def payment_health_check(request: Request):
    """Payment service health check"""
    return {
        "status": "healthy",
        "service": "payment",
        "stripe_mode": "LIVE" if settings.STRIPE_SECRET_KEY.startswith("sk_live") else "TEST",
    }