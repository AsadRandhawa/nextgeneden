/**
 * Subscription Plans Configuration - V2
 * Defines all available plans with their credits and pricing
 * 
 * V2 Changes:
 * - Plans renamed: free → starter (note: actual "free" removed, users select plan after onboarding)
 * - Pro plan removed
 * - Business plan pricing updated
 * - Enterprise plan added with custom credits
 * - Monthly/Annual billing cycles with 20% annual discount
 * 
 * These are local defaults - actual plans should be fetched from API:
 * const plans = await getPlans();
 */

export const PLANS = {
  starter: {
    id: 'starter',
    plan: 'starter',
    name: 'Starter',
    description: 'Perfect for getting started',
    credits_per_month: 700,
    usage_limit: 700,
    monthlyCredits: 700,
    pricing: {
      monthly: {
        price: 29.00,
        currency: 'USD',
        billing_frequency: 'month',
        price_display: '$29/month'
      },
      annual: {
        price: 279.00,
        currency: 'USD',
        billing_frequency: 'year',
        discount_percentage: 20,
        savings: 69.00,
        savings_text: 'Save $69/year vs monthly',
        price_display: '$279/year'
      }
    },
    features: [
      '700 credits/month',
      'Email support',
      'Basic analytics',
      'Access to all basic tools'
    ],
    color: 'blue',
    popular: false,
    cta: 'Get Started'
  },
  business: {
    id: 'business',
    plan: 'business',
    name: 'Business',
    description: 'For growing businesses',
    credits_per_month: 2000,
    usage_limit: 2000,
    monthlyCredits: 2000,
    pricing: {
      monthly: {
        price: 99.00,
        currency: 'USD',
        billing_frequency: 'month',
        price_display: '$99/month'
      },
      annual: {
        price: 949.00,
        currency: 'USD',
        billing_frequency: 'year',
        discount_percentage: 20,
        savings: 239.00,
        savings_text: 'Save $239/year vs monthly',
        price_display: '$949/year'
      }
    },
    features: [
      '2000 credits/month',
      'Priority support',
      'Advanced analytics',
      'API access',
      'All Business Plan features'
    ],
    color: 'amber',
    popular: true,
    cta: 'Start Business Plan'
  },
  enterprise: {
    id: 'enterprise',
    plan: 'enterprise',
    name: 'Enterprise',
    description: 'Custom solutions for large teams',
    credits_per_month: null, // Dynamic, set by custom_credits
    usage_limit: null,
    monthlyCredits: null,
    pricing: {
      annual: {
        price_formula: 'custom_credits / 30',
        discount_percentage: 20,
        price_display: 'Custom',
        billing_frequency: 'year'
      }
    },
    billing_frequency: 'annual_only',
    features: [
      'Custom credits (3000-10000+)',
      'Dedicated support',
      'Custom integrations',
      'SLA guarantee',
      'All features included'
    ],
    color: 'purple',
    popular: false,
    cta: 'Contact Sales',
    customOnly: true,
    note: 'Contact sales or use custom pricing calculator'
  }
};

/**
 * Get plan by ID
 * @param {string} planId - Plan identifier (starter, business, enterprise)
 * @returns {object} Plan configuration
 */
export const getPlanById = (planId) => {
  return PLANS[planId] || PLANS.starter;
};

/**
 * Get all plans as array
 * @returns {array} Array of plan objects
 */
export const getAllPlans = () => {
  return Object.values(PLANS);
};

/**
 * Get paid plans (non-free)
 * @returns {array} Array of paid plan objects
 */
export const getPaidPlans = () => {
  return Object.values(PLANS);
};

/**
 * Check if plan is paid
 * @param {string} planId - Plan identifier
 * @returns {boolean} True if plan requires payment
 */
export const isPaidPlan = (planId) => {
  return planId !== 'free';
};

/**
 * Get price for a plan and billing cycle
 * @param {string} planId - Plan identifier
 * @param {string} billingCycle - 'monthly' or 'annual'
 * @returns {number|null} Price in USD or null if not available
 */
export const getPlanPrice = (planId, billingCycle = 'monthly') => {
  const plan = PLANS[planId];
  if (!plan) return null;
  
  const pricing = plan.pricing[billingCycle];
  return pricing?.price || null;
};

/**
 * Get plan price display text
 * @param {string} planId - Plan identifier
 * @param {string} billingCycle - 'monthly' or 'annual'
 * @returns {string} Price display text (e.g., '$29/month')
 */
export const getPlanPriceDisplay = (planId, billingCycle = 'monthly') => {
  const plan = PLANS[planId];
  if (!plan) return 'Custom';
  
  const pricing = plan.pricing[billingCycle];
  return pricing?.price_display || 'Custom';
};

/**
 * Check if plan supports a billing cycle
 * @param {string} planId - Plan identifier
 * @param {string} billingCycle - 'monthly' or 'annual'
 * @returns {boolean} True if plan supports this billing cycle
 */
export const supportsBillingCycle = (planId, billingCycle) => {
  const plan = PLANS[planId];
  if (!plan) return false;
  
  if (planId === 'enterprise') {
    return billingCycle === 'annual';
  }
  
  return billingCycle === 'monthly' || billingCycle === 'annual';
};

/**
 * Calculate savings for annual billing
 * @param {string} planId - Plan identifier
 * @returns {object|null} Object with savings amount and text, or null if not applicable
 */
export const getAnnualSavings = (planId) => {
  const plan = PLANS[planId];
  if (!plan || planId === 'enterprise') return null;
  
  const annual = plan.pricing.annual;
  return annual ? {
    amount: annual.savings,
    text: annual.savings_text,
    percentage: annual.discount_percentage
  } : null;
};

/**
 * Get plan hierarchy level for comparing plans
 * @param {string} planId - Plan identifier
 * @returns {number} Hierarchy level (0=starter, 1=business, 2=enterprise)
 */
export const getPlanHierarchy = (planId) => {
  const hierarchy = {
    'starter': 0,
    'business': 1,
    'enterprise': 2
  };
  return hierarchy[planId] || 0;
};

/** Enterprise credits bounds (enforced in UI and backend) */
export const ENTERPRISE_CREDITS_MIN = 3000;
export const ENTERPRISE_CREDITS_MAX = 10000;

/**
 * Calculate enterprise pricing based on selected credits.
 * Formula: Monthly price = credits ÷ 30. Annual = 12 × monthly with 20% discount.
 * Example: 5000 credits → $166.67/month → $1,600/year (with 20% discount), save $400/year.
 *
 * @param {number} credits - Number of credits per month (3000–10000)
 * @returns {{ monthly_price: number, annual_price: string, annual_savings: string, monthly_equivalent: string }} monthly_price (number), annual_price, annual_savings, monthly_equivalent (effective per month when paying annual)
 */
export const calculateEnterprisePrice = (credits) => {
  const clamped = Math.max(ENTERPRISE_CREDITS_MIN, Math.min(ENTERPRISE_CREDITS_MAX, Number(credits) || ENTERPRISE_CREDITS_MIN));

  // Monthly price = credits ÷ 30
  const monthly_price = clamped / 30;
  // Full year if paid monthly
  const annual_full = monthly_price * 12;
  // 20% discount on annual
  const ANNUAL_DISCOUNT = 0.2;
  const annual_price = annual_full * (1 - ANNUAL_DISCOUNT);
  const annual_savings = annual_full - annual_price;
  // Effective per month when paying annual (for display)
  const monthly_equivalent = (annual_price / 12);

  return {
    monthly_price: Math.round(monthly_price * 100) / 100,
    annual_price: annual_price.toFixed(2),
    annual_savings: annual_savings.toFixed(2),
    monthly_equivalent: monthly_equivalent.toFixed(2),
    savings: annual_savings.toFixed(2), // alias for UI
  };
};

export default PLANS;
