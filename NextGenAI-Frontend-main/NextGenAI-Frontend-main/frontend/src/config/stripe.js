import { loadStripe } from '@stripe/stripe-js';
import logger from '../utils/logger';

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

if (!stripePublishableKey && import.meta.env.DEV) {
  logger.warn('VITE_STRIPE_PUBLISHABLE_KEY not set; Stripe features will be disabled.');
}

// Only load Stripe when key is present (production-safe)
export const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

export default stripePromise;
