"""
Stripe Webhook Service - NextGenAI Pricing v2

Flow:
1. Subscription created in POST /checkout (is_active=False, payment_status=pending)
2. customer.subscription.created fires → activates subscription, sets stripe_subscription_id,
   renewal_date, last_payment_date, creates CreditResetSchedule for annual plans
3. customer.subscription.updated fires right after → only updates safe fields,
   never overwrites payment_status or stripe_subscription_id
4. invoice.payment_succeeded fires → handles renewals only (not initial activation)
5. invoice.payment_failed fires → marks payment as failed
6. customer.subscription.deleted fires → deactivates subscription
"""

import stripe
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
import logging
from uuid import UUID, uuid4

from app.models.subscription import Subscription
from app.models.webhook_event import WebhookEvent
from app.models.credit_reset_schedule import CreditResetSchedule
from app.models.credit_ledger import CreditLedger
from app.models.enums import SubscriptionPlan, BillingCycle
from app.core.config import settings

logger = logging.getLogger(__name__)


class StripeWebhookService:

    # =========================================================
    # HELPERS
    # =========================================================

    @staticmethod
    def get_billing_cycle_from_stripe_price_id(stripe_price_id: str) -> str:
        """Map Stripe price ID → billing cycle string."""
        if stripe_price_id in (settings.STRIPE_PRICE_ID_STARTER_ANNUAL, settings.STRIPE_PRICE_ID_BUSINESS_ANNUAL):
            return "annual"
        if stripe_price_id in (settings.STRIPE_PRICE_ID_STARTER_MONTHLY, settings.STRIPE_PRICE_ID_BUSINESS_MONTHLY):
            return "monthly"
        # Unknown price ID (e.g. dynamically-created enterprise price) — fall
        # back to the billing_cycle already stored on the subscription row.
        return None

    @staticmethod
    def get_plan_from_stripe_price_id(stripe_price_id: str) -> str:
        """Map Stripe price ID → plan string. Returns None if not recognised."""
        if stripe_price_id in (settings.STRIPE_PRICE_ID_STARTER_MONTHLY, settings.STRIPE_PRICE_ID_STARTER_ANNUAL):
            return "starter"
        if stripe_price_id in (settings.STRIPE_PRICE_ID_BUSINESS_MONTHLY, settings.STRIPE_PRICE_ID_BUSINESS_ANNUAL):
            return "business"
        return None  # enterprise or unknown — caller must not overwrite plan

    @staticmethod
    def _to_uuid(value) -> UUID:
        """
        BUG 5 FIX: Safely coerce a value to a native UUID object.

        Subscription.id is stored as a String (str(uuid4())) in payment.py.
        CreditResetSchedule and CreditLedger FK columns are UUID(as_uuid=True).
        Passing a plain string into a UUID column causes a type error in
        PostgreSQL via asyncpg/psycopg2 depending on driver strictness.
        Always convert to UUID before inserting into UUID-typed columns.
        """
        if isinstance(value, UUID):
            return value
        return UUID(str(value))

    # =========================================================
    # IDEMPOTENCY
    # =========================================================

    @staticmethod
    def check_webhook_processed(db: Session, webhook_event_id: str) -> bool:
        return db.query(WebhookEvent).filter(
            WebhookEvent.stripe_event_id == webhook_event_id
        ).first() is not None

    @staticmethod
    def record_webhook_processed(db: Session, webhook_event_id: str, event_type: str, status: str = "processed"):
        try:
            db.add(WebhookEvent(
                stripe_event_id=webhook_event_id,
                event_type=event_type,
                status=status,
                processed_at=datetime.now(timezone.utc)
            ))
            db.commit()
        except IntegrityError:
            db.rollback()

    # =========================================================
    # MAIN ROUTER
    # =========================================================

    @staticmethod
    def handle_webhook(event: dict, db: Session):
        event_id = event["id"]
        event_type = event["type"]

        logger.info("Webhook received", extra={"event_id": event_id, "event_type": event_type})

        if StripeWebhookService.check_webhook_processed(db, event_id):
            logger.info(f"Webhook already processed: {event_id}")
            return

        try:
            if event_type == "customer.subscription.created":
                StripeWebhookService.handle_customer_subscription_created(db, event_id, event["data"]["object"])
            elif event_type == "customer.subscription.updated":
                StripeWebhookService.handle_customer_subscription_updated(db, event_id, event["data"]["object"])
            elif event_type == "customer.subscription.deleted":
                StripeWebhookService.handle_customer_subscription_deleted(db, event_id, event["data"]["object"])
            elif event_type == "invoice.payment_succeeded":
                StripeWebhookService.handle_invoice_payment_succeeded(db, event_id, event["data"]["object"])
            elif event_type == "invoice.payment_failed":
                StripeWebhookService.handle_invoice_payment_failed(db, event_id, event["data"]["object"])
            else:
                logger.warning(f"Unhandled webhook event type: {event_type}")

            StripeWebhookService.record_webhook_processed(db, event_id, event_type, "processed")

        except Exception as e:
            logger.error("Webhook failed", extra={"event_id": event_id, "event_type": event_type, "error": str(e)}, exc_info=True)
            StripeWebhookService.record_webhook_processed(db, event_id, event_type, "failed")
            raise

    # =========================================================
    # customer.subscription.created
    # =========================================================

    @staticmethod
    def handle_customer_subscription_created(db: Session, event_id: str, subscription_data: dict):
        """
        Activates the pending subscription created during checkout.

        Sets: stripe_subscription_id, stripe_price_id, billing_cycle, renewal_date,
              next_billing_date, last_payment_date, is_active=True, payment_status=succeeded.

        Also creates CreditResetSchedule for annual plans.
        Writes a CreditLedger ACTIVATION entry for audit trail.
        """
        try:
            customer_id = subscription_data.get("customer")
            stripe_subscription_id = subscription_data.get("id")

            logger.info("Processing subscription.created", extra={"customer_id": customer_id})

            subscription = db.query(Subscription).filter(
                Subscription.stripe_customer_id == customer_id,
                Subscription.payment_status == "pending"
            ).with_for_update().first()

            if not subscription:
                logger.error(
                    "Pending subscription not found for customer",
                    extra={"customer_id": customer_id}
                )
                raise Exception(f"Pending subscription not found for customer {customer_id}")

            items = subscription_data.get("items", {}).get("data", [])
            if not items:
                raise Exception("No items in Stripe subscription data")

            stripe_price_id = items[0].get("price", {}).get("id")

            # Resolve billing_cycle from Stripe price ID.
            # For enterprise, the price ID is dynamically created by Stripe so
            # it won't match any config value — fall back to what's already
            # stored on the subscription row (set during checkout).
            resolved_billing_cycle = StripeWebhookService.get_billing_cycle_from_stripe_price_id(stripe_price_id)
            billing_cycle = resolved_billing_cycle or subscription.billing_cycle.value

            # Resolve renewal date from Stripe (authoritative source).
            current_period_end = items[0].get("current_period_end")
            if current_period_end:
                renewal_date = datetime.fromtimestamp(current_period_end, tz=timezone.utc)
            else:
                renewal_date = datetime.now(timezone.utc) + timedelta(days=365 if billing_cycle == "annual" else 30)

            # ── ACTIVATE ──────────────────────────────────────────────────
            subscription.stripe_subscription_id = stripe_subscription_id
            subscription.stripe_price_id = stripe_price_id
            subscription.billing_cycle = BillingCycle[billing_cycle]
            subscription.renewal_date = renewal_date
            subscription.next_billing_date = renewal_date
            subscription.last_payment_date = datetime.now(timezone.utc)
            subscription.is_active = True
            subscription.payment_status = "succeeded"
            subscription.payment_error_message = None

            # ── CREDIT RESET SCHEDULE (annual only) ───────────────────────
            if billing_cycle == "annual":
                # Guard: don't create a duplicate if webhook fires twice
                existing_schedule = db.query(CreditResetSchedule).filter(
                    CreditResetSchedule.subscription_id == StripeWebhookService._to_uuid(subscription.id)
                ).first()

                if not existing_schedule:
                    reset_schedule = CreditResetSchedule(
                        id=uuid4(),  # ← BUG 5 FIX: native UUID, not str(uuid4())
                        subscription_id=StripeWebhookService._to_uuid(subscription.id),
                        last_reset_at=None,
                        next_reset_at=datetime.now(timezone.utc) + timedelta(days=30),
                        reset_count=0,
                        credits_per_reset=subscription.usage_limit,
                        is_active=True,
                    )
                    db.add(reset_schedule)

            # ── AUDIT LEDGER ──────────────────────────────────────────────
            ledger = CreditLedger(
                id=uuid4(),  # ← BUG 5 FIX: native UUID
                user_id=StripeWebhookService._to_uuid(subscription.user_id),
                subscription_id=StripeWebhookService._to_uuid(subscription.id),
                operation_type="ACTIVATION",
                amount=0,
                balance_before=0,
                balance_after=0,
                reason="payment_confirmed_via_webhook",
                extra_data={"stripe_subscription_id": stripe_subscription_id},
            )
            db.add(ledger)
            db.commit()

            logger.info(
                "Subscription activated",
                extra={
                    "customer_id": customer_id,
                    "subscription_id": str(subscription.id),
                    "plan": subscription.plan.value,
                    "billing_cycle": billing_cycle,
                    "stripe_subscription_id": stripe_subscription_id,
                }
            )

        except Exception as e:
            logger.error("handle_customer_subscription_created failed", extra={"error": str(e)}, exc_info=True)
            raise

    # =========================================================
    # customer.subscription.updated
    # =========================================================

    @staticmethod
    def handle_customer_subscription_updated(db: Session, event_id: str, subscription_data: dict):
        """
        Handles Stripe-side subscription changes: renewals, plan changes,
        cancellation scheduling, and period-end date updates.

        BUG 6 FIX — What we must NOT do here:
        1. Never overwrite payment_status — subscription.created already set it
           to "succeeded". Overwriting here could reset a paid subscription to
           "pending" if the updated event fires before created is fully committed.
        2. Never overwrite stripe_subscription_id — it was set by subscription.created.
        3. Never overwrite the plan for enterprise subscriptions — the Stripe
           price ID on an enterprise plan is dynamically created and won't match
           any known config value. get_plan_from_stripe_price_id() would return
           None and we'd crash, or return "starter" as a fallback and silently
           corrupt the plan.
        """
        try:
            customer_id = subscription_data.get("customer")

            subscription = db.query(Subscription).filter(
                Subscription.stripe_customer_id == customer_id
            ).with_for_update().first()

            if not subscription:
                logger.error(f"Subscription not found for customer: {customer_id}")
                raise Exception("Subscription not found")

            items = subscription_data.get("items", {}).get("data", [])
            if items:
                stripe_price_id = items[0].get("price", {}).get("id")

                # Only update plan for starter/business — enterprise price IDs are
                # dynamic and won't be found in config (BUG 6 FIX)
                if subscription.plan != SubscriptionPlan.enterprise:
                    resolved_plan = StripeWebhookService.get_plan_from_stripe_price_id(stripe_price_id)
                    if resolved_plan:
                        subscription.plan = SubscriptionPlan[resolved_plan]
                    # If resolved_plan is None (unknown price ID on a non-enterprise
                    # plan), log a warning but do not overwrite with a wrong value.
                    else:
                        logger.warning(
                            "Could not resolve plan from price ID in subscription.updated — leaving plan unchanged",
                            extra={"customer_id": customer_id, "stripe_price_id": stripe_price_id}
                        )

                # Only update billing_cycle if we can confidently resolve it
                resolved_billing_cycle = StripeWebhookService.get_billing_cycle_from_stripe_price_id(stripe_price_id)
                if resolved_billing_cycle:
                    subscription.billing_cycle = BillingCycle[resolved_billing_cycle]

                # Always update stripe_price_id to reflect current Stripe state
                subscription.stripe_price_id = stripe_price_id

                # Renewal date is authoritative from Stripe
                current_period_end = items[0].get("current_period_end")
                if current_period_end:
                    renewal_date = datetime.fromtimestamp(current_period_end, tz=timezone.utc)
                    subscription.renewal_date = renewal_date
                    subscription.next_billing_date = renewal_date

            # Update active status from Stripe's status field
            stripe_status = subscription_data.get("status")
            subscription.is_active = stripe_status == "active"

            # Reflect cancellation scheduling
            subscription.cancel_at_period_end = subscription_data.get("cancel_at_period_end", False)

            # ── DO NOT touch payment_status here (BUG 6 FIX) ──────────────
            # payment_status is managed by:
            #   - subscription.created  → sets "succeeded"
            #   - invoice.payment_succeeded → keeps "succeeded" on renewals
            #   - invoice.payment_failed → sets "failed"
            #   - subscription.deleted → sets "cancelled"
            # Touching it here would race with those handlers.

            db.commit()

            logger.info("Subscription updated", extra={"customer_id": customer_id, "stripe_status": stripe_status})

        except Exception as e:
            logger.error("handle_customer_subscription_updated failed", extra={"error": str(e)}, exc_info=True)
            raise

    # =========================================================
    # customer.subscription.deleted
    # =========================================================

    @staticmethod
    def handle_customer_subscription_deleted(db: Session, event_id: str, subscription_data: dict):
        """Deactivate subscription when it ends (period end or immediate cancel)."""
        try:
            customer_id = subscription_data.get("customer")

            subscription = db.query(Subscription).filter(
                Subscription.stripe_customer_id == customer_id
            ).with_for_update().first()

            if not subscription:
                logger.error(f"Subscription not found for customer: {customer_id}")
                raise Exception("Subscription not found")

            subscription.is_active = False
            subscription.payment_status = "cancelled"
            subscription.cancellation_date = datetime.now(timezone.utc)

            db.commit()

            logger.info("Subscription cancelled", extra={"customer_id": customer_id})

        except Exception as e:
            logger.error("handle_customer_subscription_deleted failed", extra={"error": str(e)}, exc_info=True)
            raise

    # =========================================================
    # invoice.payment_succeeded
    # =========================================================

    @staticmethod
    def handle_invoice_payment_succeeded(db: Session, event_id: str, invoice_data: dict):
        """
        Handles renewal payments only.

        The initial activation is handled entirely by customer.subscription.created.
        This handler guards against that case: if the subscription is still pending
        (subscription.created hasn't committed yet), we skip silently rather than
        partially activating it without setting stripe_subscription_id etc.
        """
        try:
            customer_id = invoice_data.get("customer")
            amount_paid = invoice_data.get("amount_paid", 0) / 100

            subscription = db.query(Subscription).filter(
                Subscription.stripe_customer_id == customer_id
            ).with_for_update().first()

            if not subscription:
                # subscription.created hasn't run yet — nothing to update
                logger.info(
                    "invoice.payment_succeeded: subscription not found yet — subscription.created will activate it",
                    extra={"customer_id": customer_id}
                )
                return

            if subscription.payment_status == "pending":
                # subscription.created will handle full activation — don't
                # partially activate here (would leave stripe_subscription_id=None etc.)
                logger.info(
                    "invoice.payment_succeeded: subscription still pending — skipping, subscription.created will activate",
                    extra={"customer_id": customer_id}
                )
                return

            # Renewal payment — keep subscription active and record payment date
            subscription.payment_status = "succeeded"
            subscription.last_payment_date = datetime.now(timezone.utc)
            subscription.payment_error_message = None
            subscription.is_active = True

            db.commit()

            logger.info("Renewal payment succeeded", extra={"customer_id": customer_id, "amount": amount_paid})

        except Exception as e:
            logger.error("handle_invoice_payment_succeeded failed", extra={"error": str(e)}, exc_info=True)
            raise

    # =========================================================
    # invoice.payment_failed
    # =========================================================

    @staticmethod
    def handle_invoice_payment_failed(db: Session, event_id: str, invoice_data: dict):
        """Mark subscription as payment failed. Stripe will retry automatically."""
        try:
            customer_id = invoice_data.get("customer")

            subscription = db.query(Subscription).filter(
                Subscription.stripe_customer_id == customer_id
            ).with_for_update().first()

            if not subscription:
                logger.warning(f"Subscription not found for failed payment: {customer_id}")
                return

            subscription.payment_status = "failed"
            subscription.payment_error_message = "Payment failed - retrying"

            db.commit()

            logger.info("Payment failed", extra={"customer_id": customer_id})

        except Exception as e:
            logger.error("handle_invoice_payment_failed failed", extra={"error": str(e)}, exc_info=True)
            raise