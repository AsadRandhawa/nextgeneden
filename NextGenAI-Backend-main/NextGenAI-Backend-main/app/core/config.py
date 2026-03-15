from pydantic import BaseModel
from dotenv import load_dotenv
from typing import Optional, Dict
import os

load_dotenv()


class Settings(BaseModel):
    # ================================
    # ENVIRONMENT
    # ================================
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")  # "development" or "production"
    
    # ================================
    # JWT
    # ================================
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", 60)
    )

    # ================================
    # DATABASE
    # ================================
    DATABASE_URL: str = os.getenv("DATABASE_URL")

    # ================================
    # OPENAI
    # ================================
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    OPENAI_PAID_MODEL: str = os.getenv("OPENAI_PAID_MODEL", "gpt-4o-mini")

    # ================================
    # STRIPE - SUBSCRIPTION PLANS (UPDATED)
    # ================================
    STRIPE_SECRET_KEY: Optional[str] = os.getenv("STRIPE_SECRET_KEY")
    STRIPE_PUBLISHABLE_KEY: Optional[str] = os.getenv("STRIPE_PUBLISHABLE_KEY")
    STRIPE_WEBHOOK_SECRET: str = os.getenv("STRIPE_WEBHOOK_SECRET", "")
    
    # ✅ NEW STRUCTURE: Stripe price IDs organized by plan and billing cycle
    # These are created in Stripe dashboard and added to .env
    
    # STARTER PLAN (700 credits/month)
    STRIPE_PRICE_ID_STARTER_MONTHLY: Optional[str] = os.getenv("STRIPE_PRICE_ID_STARTER_MONTHLY", "")
    STRIPE_PRICE_ID_STARTER_ANNUAL: Optional[str] = os.getenv("STRIPE_PRICE_ID_STARTER_ANNUAL", "")
    
    # BUSINESS PLAN (2000 credits/month)
    STRIPE_PRICE_ID_BUSINESS_MONTHLY: Optional[str] = os.getenv("STRIPE_PRICE_ID_BUSINESS_MONTHLY", "")
    STRIPE_PRICE_ID_BUSINESS_ANNUAL: Optional[str] = os.getenv("STRIPE_PRICE_ID_BUSINESS_ANNUAL", "")
    
    # ENTERPRISE PLAN (Custom 3000-10000 credits/month, annual only)
    # Note: Enterprise doesn't have fixed Stripe price - we create it dynamically at checkout
    # But you can optionally create a placeholder: STRIPE_PRICE_ID_ENTERPRISE_ANNUAL

    # ✅ Credit allocation per plan (source of truth)
    PLAN_CREDITS: Dict[str, int] = {
        "starter": 100,    # Starter tier: 100 credits/month
        "business": 500,   # Business tier: 500 credits/month
    }
    
    # ✅ NEW: Pricing by billing cycle (for display and validation)
    PLAN_PRICING_MONTHLY: Dict[str, float] = {
        "starter": 29.0,       # $29/month
        "business": 99.0       # $99/month
    }
    
    PLAN_PRICING_ANNUAL: Dict[str, float] = {
        "starter": 279.0,      # $279/year (29 × 12 × 0.8 = $278.40 ≈ $279)
        "business": 949.0      # $949/year (99 × 12 × 0.8 = $950.40 ≈ $949)
    }
    
    # ✅ Allowed billing cycles per plan
    ALLOWED_BILLING_CYCLES: Dict[str, list] = {
        "starter": ["monthly", "annual"],
        "business": ["monthly", "annual"],
    }
    
    # ✅ Annual discount percentage
    ANNUAL_DISCOUNT_PERCENTAGE: int = 20  # 20% discount for annual billing

    # Credit consumption per tool type
    CREDIT_CONSUMPTION: Dict[str, int] = {
        "standard": 2,   # Standard/free tools
        "premium": 3,    # Premium tools
        "agent": 5       # AI Agents
    }
    
    # Subscription billing cycle (in days) - deprecated, use renewal_date from Stripe instead
    SUBSCRIPTION_BILLING_CYCLE_DAYS: int = 30
    
    # ✅ HELPER: Get Stripe price ID by plan and billing cycle
    def get_stripe_price_id(self, plan: str, billing_cycle: str = "monthly") -> str:
        """
        Get Stripe price ID for a given plan and billing cycle.

        Args:
            plan: "starter" or "business"
            billing_cycle: "monthly" or "annual"

        Returns:
            Stripe price ID string

        Raises:
            ValueError if plan/cycle combination not found
        """
        if plan == "starter":
            if billing_cycle == "monthly":
                return self.STRIPE_PRICE_ID_STARTER_MONTHLY or ""
            elif billing_cycle == "annual":
                return self.STRIPE_PRICE_ID_STARTER_ANNUAL or ""
        elif plan == "business":
            if billing_cycle == "monthly":
                return self.STRIPE_PRICE_ID_BUSINESS_MONTHLY or ""
            elif billing_cycle == "annual":
                return self.STRIPE_PRICE_ID_BUSINESS_ANNUAL or ""

        raise ValueError(f"Invalid plan/cycle combination: {plan}/{billing_cycle}")
    
    # ✅ HELPER: Get price by plan and billing cycle
    def get_plan_price(self, plan: str, billing_cycle: str = "monthly") -> float:
        """
        Get price for a given plan and billing cycle.

        Args:
            plan: "starter" or "business"
            billing_cycle: "monthly" or "annual"

        Returns:
            Price in USD

        Raises:
            ValueError if plan/cycle combination not found
        """
        if plan == "starter":
            return self.PLAN_PRICING_MONTHLY["starter"] if billing_cycle == "monthly" else self.PLAN_PRICING_ANNUAL["starter"]
        elif plan == "business":
            return self.PLAN_PRICING_MONTHLY["business"] if billing_cycle == "monthly" else self.PLAN_PRICING_ANNUAL["business"]

        raise ValueError(f"Invalid plan: {plan}")
    
    # ✅ DEPRECATED: Keep for backward compatibility, but don't use
    @property
    def STRIPE_PLAN_PRICING(self) -> Dict[str, str]:
        """
        DEPRECATED: Use get_stripe_price_id() instead
        Kept for backward compatibility only
        """
        return {
            "starter": self.STRIPE_PRICE_ID_STARTER_MONTHLY or "",
            "business": self.STRIPE_PRICE_ID_BUSINESS_MONTHLY or ""
        }
    
    @property
    def STRIPE_PRICE_ID_PRO(self) -> str:
        """DEPRECATED: Use STRIPE_PRICE_ID_STARTER_MONTHLY instead"""
        return self.STRIPE_PRICE_ID_STARTER_MONTHLY or ""
    
    @property
    def STRIPE_PRICE_ID_BUSINESS(self) -> str:
        """DEPRECATED: Use STRIPE_PRICE_ID_BUSINESS_MONTHLY instead"""
        return self.STRIPE_PRICE_ID_BUSINESS_MONTHLY or ""
    
    # ================================
    # COOKIE SECURITY SETTINGS
    # ================================
    @property
    def COOKIE_SECURE(self) -> bool:
        """
        Dynamically set cookie secure flag based on environment.
        - Development: False (allows HTTP for localhost)
        - Production: True (requires HTTPS)
        """
        return self.ENVIRONMENT == "production"
    
    @property
    def COOKIE_SAMESITE(self) -> str:
        """
        SameSite cookie policy.
        - "lax" for development (same-origin)
        - "none" for production (cross-origin, requires secure=True)
        """
        return "none" if self.ENVIRONMENT == "production" else "lax"
    
    @property
    def COOKIE_DOMAIN(self) -> Optional[str]:
        """
        Optional: Set cookie domain for subdomain sharing.
        Example: ".yourdomain.com" allows cookie sharing between:
        - app.yourdomain.com
        - api.yourdomain.com
        Leave None for same-domain only.
        """
        return os.getenv("COOKIE_DOMAIN", None)
    
    # ================================
    # MONITORING & LOGGING
    # ================================
    SENTRY_DSN: Optional[str] = os.getenv("SENTRY_DSN", None)
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")

    # ================================
    # REDIS CACHING
    # ================================
    REDIS_URL: Optional[str] = os.getenv("REDIS_URL", None)  # e.g. redis://localhost:6379/0

    # ================================
    # CORS MIDDLEWARE
    # ================================
    FRONTEND_URL: Optional[str] = os.getenv("FRONTEND_URL")
    FRONTEND_URL_LOCAL: Optional[str] = os.getenv("FRONTEND_URL_LOCAL")

    # ================================
    # GOOGLE
    # ================================
    GOOGLE_API_KEY: Optional[str] = os.getenv("GOOGLE_API_KEY")
    
    # ================================
    # EMAIL (Brevo HTTP API)
    # ================================
    BREVO_API_KEY: Optional[str] = os.getenv("BREVO_API_KEY")
    BREVO_SENDER_EMAIL: Optional[str] = os.getenv("BREVO_SENDER_EMAIL")
    BREVO_SENDER_NAME: Optional[str] = os.getenv("BREVO_SENDER_NAME", "NxtGenAI")


settings = Settings()


# ================================
# VALIDATION
# ================================
if not settings.JWT_SECRET_KEY:
    raise ValueError("JWT_SECRET_KEY is not set.")

if not settings.DATABASE_URL:
    raise ValueError("DATABASE_URL is not set.")

if not settings.OPENAI_API_KEY:
    raise ValueError("OPENAI_API_KEY is not set.")

if not settings.FRONTEND_URL:
    raise ValueError("FRONTEND_URL is not set (CORS will fail).")

if not settings.STRIPE_SECRET_KEY:
    print("WARNING: Stripe payments will not work (STRIPE_SECRET_KEY missing)")

# Validate Stripe price IDs for production
if not all([
    settings.STRIPE_PRICE_ID_STARTER_MONTHLY,
    settings.STRIPE_PRICE_ID_STARTER_ANNUAL,
    settings.STRIPE_PRICE_ID_BUSINESS_MONTHLY,
    settings.STRIPE_PRICE_ID_BUSINESS_ANNUAL
]):
    print("WARNING: Stripe plan pricing not fully configured - missing price IDs")
    print(f"  Starter Monthly: {settings.STRIPE_PRICE_ID_STARTER_MONTHLY or 'MISSING'}")
    print(f"  Starter Annual: {settings.STRIPE_PRICE_ID_STARTER_ANNUAL or 'MISSING'}")
    print(f"  Business Monthly: {settings.STRIPE_PRICE_ID_BUSINESS_MONTHLY or 'MISSING'}")
    print(f"  Business Annual: {settings.STRIPE_PRICE_ID_BUSINESS_ANNUAL or 'MISSING'}")

if not settings.BREVO_API_KEY:
    print("WARNING: Email service will not work (BREVO_API_KEY missing)")

if not settings.BREVO_SENDER_EMAIL:
    print("WARNING: Email service will not work (BREVO_SENDER_EMAIL missing)")