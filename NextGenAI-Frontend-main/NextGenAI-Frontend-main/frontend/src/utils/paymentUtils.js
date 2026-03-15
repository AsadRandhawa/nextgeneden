/**
 * Payment Utilities
 * Helper functions for payment-related operations
 */

import { getSubscriptionStatus, cancelSubscription as apiCancelSubscription } from '../api/payments';
import logger from './logger';

/**
 * Format price for display
 * @param {number} price - Price in dollars
 * @returns {string} Formatted price (e.g., "$9.99")
 */
export const formatPrice = (price) => {
  if (typeof price !== 'number') return '$0.00';
  return `$${price.toFixed(2)}`;
};

/**
 * Format credits for display
 * @param {number} credits - Number of credits
 * @returns {string} Formatted credits (e.g., "1,000")
 */
export const formatCredits = (credits) => {
  if (typeof credits !== 'number') return '0';
  return credits.toLocaleString();
};

/**
 * Calculate days until renewal
 * @param {string} renewalDate - ISO date string
 * @returns {number} Days remaining
 */
export const daysUntilRenewal = (renewalDate) => {
  if (!renewalDate) return 0;
  const renewal = new Date(renewalDate);
  const now = new Date();
  const diff = renewal - now;
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return Math.max(0, days);
};

/**
 * Format renewal date for display
 * @param {string} renewalDate - ISO date string
 * @returns {string} Formatted date (e.g., "Jan 28, 2026")
 */
export const formatRenewalDate = (renewalDate) => {
  if (!renewalDate) return 'N/A';
  return new Date(renewalDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

/**
 * Get subscription status and handle errors
 * @returns {Promise<Object|null>} Subscription data or null on error
 */
export const fetchSubscriptionSafely = async () => {
  try {
    const response = await getSubscriptionStatus();
    return response?.data || response || null;
  } catch (error) {
    logger.error('Failed to fetch subscription:', error);
    return null;
  }
};

/**
 * Cancel subscription with confirmation
 * @param {string} renewalDate - User's renewal date (for confirmation message)
 * @returns {Promise<boolean>} True if cancelled, false otherwise
 */
export const confirmAndCancelSubscription = async (renewalDate) => {
  const expiryDate = formatRenewalDate(renewalDate);
  
  const confirmed = window.confirm(
    `Are you sure you want to cancel your subscription?\n\n` +
    `Your subscription will end on ${expiryDate}.\n` +
    `You will lose access to all paid features after this date.`
  );

  if (!confirmed) {
    return false;
  }

  try {
    const response = await apiCancelSubscription();
    return response?.status === 'success';
  } catch (error) {
    logger.error('Failed to cancel subscription:', error);
    throw error;
  }
};

/**
 * Check if subscription is active and not pending cancellation
 * @param {Object} subscription - Subscription data
 * @returns {boolean} True if active
 */
export const isSubscriptionActive = (subscription) => {
  if (!subscription) return false;
  return subscription.is_active === true && !subscription.cancel_at_period_end;
};

/**
 * Check if user has remaining credits
 * @param {number} remainingCredits - Remaining credits count
 * @param {number} threshold - Warning threshold (default: 50)
 * @returns {string} 'ok', 'warning', or 'critical'
 */
export const getCreditsStatus = (remainingCredits, threshold = 50) => {
  if (remainingCredits === undefined || remainingCredits === null) {
    return 'unknown';
  }
  if (remainingCredits <= 0) return 'critical';
  if (remainingCredits <= threshold) return 'warning';
  return 'ok';
};

/**
 * Get credit status message
 * @param {string} status - Status from getCreditsStatus
 * @returns {Object} Message and color
 */
export const getCreditsStatusMessage = (status) => {
  const messages = {
    ok: {
      text: 'Credits available',
      color: 'green',
      bgColor: 'bg-green-50',
      textColor: 'text-green-700'
    },
    warning: {
      text: 'Credits running low',
      color: 'amber',
      bgColor: 'bg-amber-50',
      textColor: 'text-amber-700'
    },
    critical: {
      text: 'No credits remaining',
      color: 'red',
      bgColor: 'bg-red-50',
      textColor: 'text-red-700'
    },
    unknown: {
      text: 'Credit status unknown',
      color: 'gray',
      bgColor: 'bg-gray-50',
      textColor: 'text-gray-700'
    }
  };
  
  return messages[status] || messages.unknown;
};

/**
 * Check if URL contains payment success parameters
 * @returns {boolean} True if on success return
 */
export const isPaymentSuccessReturn = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get('status') === 'success' && !!params.get('session_id');
};

/**
 * Get plan details for display
 * @param {string} planId - Plan identifier
 * @returns {Object} Plan details
 */
export const getPlanDetails = (planId) => {
  const plans = {
    free: {
      displayName: 'Free',
      description: 'Perfect for getting started',
      icon: 'Zap'
    },
    pro: {
      displayName: 'Pro',
      description: 'For regular users',
      icon: 'Star'
    },
    business: {
      displayName: 'Business',
      description: 'For power users',
      icon: 'Crown'
    }
  };
  
  return plans[planId] || plans.free;
};

/**
 * Validate stripe session ID format
 * @param {string} sessionId - Session ID from URL
 * @returns {boolean} True if valid format
 */
export const isValidSessionId = (sessionId) => {
  // Stripe session IDs start with 'cs_' and are followed by alphanumeric chars
  return /^cs_[a-zA-Z0-9]+$/.test(sessionId);
};

/**
 * Get error message for payment failure
 * @param {Error} error - Error object
 * @returns {string} User-friendly error message
 */
export const getPaymentErrorMessage = (error) => {
  if (!error) return 'An unknown error occurred';
  
  if (error?.data?.detail) {
    if (Array.isArray(error.data.detail)) {
      return error.data.detail.map(e => e.msg).join(', ');
    }
    return error.data.detail;
  }
  
  if (error?.message === 'Unauthorized') {
    return 'Your session expired. Please log in again.';
  }
  
  if (error?.message === 'Network error') {
    return 'Connection failed. Please check your internet and try again.';
  }
  
  return error?.message || 'Payment failed. Please try again.';
};

export default {
  formatPrice,
  formatCredits,
  daysUntilRenewal,
  formatRenewalDate,
  fetchSubscriptionSafely,
  confirmAndCancelSubscription,
  isSubscriptionActive,
  getCreditsStatus,
  getCreditsStatusMessage,
  isPaymentSuccessReturn,
  getPlanDetails,
  isValidSessionId,
  getPaymentErrorMessage
};
