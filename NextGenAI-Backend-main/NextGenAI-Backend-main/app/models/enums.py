from enum import Enum


class SubscriptionPlan(str, Enum):
    """
    Subscription plan types - NextGenAI Pricing Tiers

    ✅ Starter: 100 credits/month - $29/mo or $279/year
    ✅ Business: 500 credits/month - $99/mo or $949/year

    REMOVED:
    ❌ Free plan - No longer offered at MVP stage
    ❌ Enterprise - Replaced by Custom Business Automation (form-based, not a subscription)
    """
    starter = "starter"    # 100 credits/month - $29/month or $279/year
    business = "business"  # 500 credits/month - $99/month or $949/year


class BillingCycle(str, Enum):
    """
    Billing cycle types for subscriptions
    
    ✅ Monthly: Charge every 30 days
    ✅ Annual: Charge once per year (20% discount applied)
    
    """
    monthly = "monthly"    # Monthly billing cycle
    annual = "annual"      # Annual billing cycle (20% discount applied)


class CreditConsumption(str, Enum):
    """Credit consumption amounts per tool type"""
    standard = "2"   # Standard/free tools: 2 credits per use
    premium = "3"    # Premium tools: 3 credits per use
    agent = "5"      # AI Agents: 5 credits per use