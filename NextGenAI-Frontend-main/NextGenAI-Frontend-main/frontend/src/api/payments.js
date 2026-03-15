import { get, post } from './client.js';
import logger from '../utils/logger';

const getFrontendOrigin = () => {
  if (typeof window === 'undefined') return '';
  return window.location.origin || '';
};

const buildRedirectUrls = () => {
  const origin = getFrontendOrigin();
  if (!origin) {
    return { origin: '', successUrl: null, cancelUrl: null };
  }
  return {
    origin,
    successUrl: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/billing/cancel`,
  };
};

/**
 * Get Available Plans
 * GET /payment/plans
 * @returns {Promise<Object>} List of all subscription plans with features and pricing
 */
export const getPlans = async () => {
  return await get('/payment/plans');
};

/**
 * Get Subscription Status
 * GET /payment/subscription
 * @returns {Promise<Object>} Current user's subscription plan, credits, renewal date, etc.
 */
export const getSubscription = async () => {
  return await get('/payment/subscription');
};

// Alias for backwards compatibility
export const getSubscriptionStatus = getSubscription;

/**
 * Create Checkout Session (V2)
 * POST /payment/checkout
 * 
 * @param {Object} checkoutData - Checkout data object
 * @param {string} checkoutData.plan - Plan type ('starter', 'business', or 'enterprise')
 * @param {string} checkoutData.billing_cycle - Billing cycle ('monthly' or 'annual')
 * @param {number|null} checkoutData.custom_credits - Custom credits for enterprise (3000-10000, or null)
 * @returns {Promise<Object>} Checkout session with checkout_url and session_id
 */
export const createCheckoutSession = async (checkoutData, legacySuccessUrl, legacyCancelUrl) => {
  const redirectUrls = buildRedirectUrls();

  let payload;
  if (typeof checkoutData === 'string') {
    // Legacy signature support (plan, successUrl, cancelUrl)
    const plan = checkoutData;
    const successUrl = legacySuccessUrl || redirectUrls.successUrl;
    const cancelUrl = legacyCancelUrl || redirectUrls.cancelUrl;
    const billingCycle = plan === 'enterprise' ? 'annual' : 'monthly';

    payload = {
      plan,
      billing_cycle: billingCycle,
      custom_credits: null,
      frontend_origin: redirectUrls.origin || undefined,
      success_url: successUrl || undefined,
      cancel_url: cancelUrl || undefined,
    };

    logger.warn('Using deprecated checkout signature. Please use V2 format with object parameter.');
  } else {
    payload = {
      plan: checkoutData.plan,
      billing_cycle: checkoutData.billing_cycle || 'monthly',
      custom_credits: checkoutData.custom_credits || null,
      frontend_origin: checkoutData.frontend_origin || redirectUrls.origin || undefined,
      success_url: checkoutData.success_url || redirectUrls.successUrl || undefined,
      cancel_url: checkoutData.cancel_url || redirectUrls.cancelUrl || undefined,
    };
  }

  const response = await post('/payment/checkout', payload);
  return response.data || response;
};

/**
 * Verify Payment
 * GET /payment/verify-payment?session_id=...
 * @param {string} sessionId - Stripe session ID from redirect URL
 * @returns {Promise<Object>} Payment verification result with subscription details
 */
export const verifyPayment = async (sessionId) => {
  return await get(`/payment/verify-payment?session_id=${encodeURIComponent(sessionId)}`);
};

/**
 * Cancel Subscription
 * POST /payment/cancel-subscription
 * @returns {Promise<Object>} Cancellation confirmation with expiration date
 */
export const cancelSubscription = async () => {
  return await post('/payment/cancel-subscription');
};
