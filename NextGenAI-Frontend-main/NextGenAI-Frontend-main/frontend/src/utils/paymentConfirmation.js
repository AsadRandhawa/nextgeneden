/**
 * Payment Confirmation Polling
 * After Stripe checkout success, poll GET /payment/subscription
 * until the webhook confirms the payment.
 *
 * Backend response shape:
 * { status: "success", subscription: { plan, billing_cycle, credits_*, is_active, payment_status, ... } }
 */

import logger from './logger';
import { getSubscription } from '../api/payments';

/**
 * Poll GET /payment/subscription until payment is confirmed by webhook.
 * Expects response: { status: "success", subscription: { payment_status: "succeeded", is_active: true, ... } }
 *
 * @param {Object} options - Configuration options
 * @param {number} [options.maxAttempts=8] - Max polling attempts (fewer = less API load)
 * @param {number} [options.delayMs=1200] - Delay between attempts (ms)
 * @param {Function} [options.onAttempt] - Callback for each attempt (attemptNumber)
 * @returns {Promise<Object|null>} subscription object or null if timeout
 */
export async function waitForPaymentConfirmation(options = {}) {
  const {
    maxAttempts = 8,
    delayMs = 1200,
    onAttempt = null,
  } = options;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await getSubscription();
      // Backend: { status: "success", subscription: { payment_status, is_active, ... } }
      const subscription = response?.subscription ?? response?.data ?? response;
      const paymentStatus = subscription?.payment_status;
      const isActive = subscription?.is_active === true;

      if (onAttempt) {
        onAttempt(attempt + 1, paymentStatus, isActive);
      }

      logger.debug(`Attempt ${attempt + 1}:`, { payment_status: paymentStatus, is_active: isActive });

      if (paymentStatus === 'succeeded' && isActive) {
        logger.info('✓ Payment confirmed by webhook!');
        return subscription;
      }

      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    } catch (error) {
      logger.warn(`Payment check attempt ${attempt + 1} failed:`, error.message);
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  logger.warn('Payment confirmation timeout. Webhook may still be processing...');
  return null;
}

/**
 * Enhanced polling with exponential backoff
 * Increases delay between attempts to reduce server load
 */
export async function waitForPaymentConfirmationWithBackoff(options = {}) {
  const {
    maxAttempts = 20,
    initialDelayMs = 300,
    maxDelayMs = 3000,
    backoffMultiplier = 1.5,
  } = options;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await getSubscription();
      const subscription = response?.subscription ?? response?.data ?? response;
      const paymentStatus = subscription?.payment_status;
      const isActive = subscription?.is_active === true;

      logger.debug(`Attempt ${attempt + 1}/${maxAttempts}:`, { payment_status: paymentStatus, is_active: isActive });

      if (paymentStatus === 'succeeded' && isActive) {
        logger.info('✓ Payment confirmed! Subscription active.');
        return subscription;
      }

      // Calculate next delay with exponential backoff
      if (attempt < maxAttempts - 1) {
        const nextDelay = Math.min(
          initialDelayMs * Math.pow(backoffMultiplier, attempt),
          maxDelayMs
        );
        await new Promise(resolve => setTimeout(resolve, nextDelay));
      }
    } catch (error) {
      logger.warn(`Attempt ${attempt + 1} failed:`, error.message);
      
      if (attempt < maxAttempts - 1) {
        const nextDelay = Math.min(
          initialDelayMs * Math.pow(backoffMultiplier, attempt),
          maxDelayMs
        );
        await new Promise(resolve => setTimeout(resolve, nextDelay));
      }
    }
  }

  logger.warn('Payment confirmation timed out after all attempts');
  return null;
}
