

import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createCheckoutSession, verifyPayment, getSubscription } from '../api/payments';
import { getPlanById, getPlanPrice, calculateEnterprisePrice, ENTERPRISE_CREDITS_MIN, ENTERPRISE_CREDITS_MAX } from '../config/plansConfig';
import { ChevronLeft, LogOut, Loader } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { logoutUser } from '../api/auth';
import { clearAuthCache } from '../components/ProtectedRoute';
import { safeStringify } from '../utils/safeJSON';
import logger from '../utils/logger';

const Checkout = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Get plan and billing cycle from navigation state
  const planId = location.state?.planId || 'starter';
  const selectedPlan = getPlanById(planId);

  // Initialize billing cycle based on plan
  const initialBillingCycle = location.state?.billingCycle || (planId === 'enterprise' ? 'annual' : 'monthly');
  const [billingCycle, setBillingCycle] = useState(initialBillingCycle);

  // Enterprise custom credits (3000-10000)
  const [customCredits, setCustomCredits] = useState(location.state?.customCredits || 5000);

  const [paymentStatus, setPaymentStatus] = useState(''); // 'success', 'error', 'loading'
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Get price based on billing cycle and custom credits
  const getDisplayPrice = () => {
    if (planId === 'enterprise' && customCredits) {
      const pricing = calculateEnterprisePrice(customCredits);
      return pricing.annual_price;
    }
    return getPlanPrice(planId, billingCycle)?.toFixed(2) || '0.00';
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch (error) {
      // Continue with logout even if API call fails
    } finally {
      clearAuthCache();
      navigate('/login', { replace: true });
    }
  };

  // Validate checkout before submitting
  const validateCheckout = () => {
    setValidationError('');

    if (planId === 'enterprise') {
      if (!customCredits || customCredits < ENTERPRISE_CREDITS_MIN || customCredits > ENTERPRISE_CREDITS_MAX) {
        setValidationError(`Custom credits must be between ${ENTERPRISE_CREDITS_MIN.toLocaleString()} and ${ENTERPRISE_CREDITS_MAX.toLocaleString()}`);
        return false;
      }

      if (billingCycle !== 'annual') {
        setValidationError('Enterprise plan supports annual billing only');
        return false;
      }
    }

    if (!billingCycle) {
      setValidationError('Please select a billing cycle');
      return false;
    }

    return true;
  };

  // Handle checkout - redirect to Stripe
  const handleCheckout = async () => {
    try {
      if (!validateCheckout()) {
        return;
      }

      setLoading(true);
      setMessage('Redirecting to payment...');

      // Create checkout session with V2 payload
      const checkoutPayload = {
        plan: planId,
        billing_cycle: planId === 'enterprise' ? 'annual' : billingCycle,
        custom_credits: planId === 'enterprise' ? customCredits : null
      };

      const response = await createCheckoutSession(checkoutPayload);

      // Backend returns the Stripe checkout URL in response.checkout_url
      const checkoutUrl = response?.checkout_url || response?.url || response?.data?.url;

      if (checkoutUrl) {
        // Redirect to Stripe checkout
        window.location.href = checkoutUrl;
      } else {
        throw new Error(`No checkout URL received from backend. Response: ${safeStringify(response, 'Invalid response')}`);
      }
    } catch (error) {
      logger.error('Checkout error:', error);

      // Extract error message
      let errorMsg = 'Failed to create checkout session';
      if (error?.data?.detail) {
        if (Array.isArray(error.data.detail)) {
          errorMsg = error.data.detail.map(e => `${e.loc?.join('.')}: ${e.msg}`).join(', ');
        } else if (typeof error.data.detail === 'string') {
          errorMsg = error.data.detail;
        }
      } else if (error?.message) {
        errorMsg = error.message;
      }

      setMessage(`Error: ${errorMsg}`);
      setPaymentStatus('error');
      setLoading(false);
    }
  };

  // Check if returning from Stripe (verify payment)
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const status = urlParams.get('status');
      const sessionId = urlParams.get('session_id');

      if (status === 'success' && sessionId) {
        verifyPaymentStatus(sessionId);
      }
    } catch (error) {
      logger.error('Parse error:', error);
    }
  }, []);

  const verifyPaymentStatus = async (sessionId) => {
    try {
      setLoading(true);
      setMessage('Verifying payment...');

      const response = await verifyPayment(sessionId);

      if (response?.data?.status === 'success') {
        setPaymentStatus('success');
        setMessage(`Successfully upgraded to ${selectedPlan.name}! You now have ${response?.data?.subscription?.remaining_credits || 'your'} credits.`);

        // Wait 3 seconds for webhook to process, then refresh subscription and redirect
        setTimeout(async () => {
          try {
            await getSubscription();
          } catch (err) {
            logger.error('Error refreshing subscription:', err);
          }
          navigate('/dashboard');
        }, 3000);
      } else if (response?.data?.status === 'pending') {
        setMessage('Payment is processing. Please check back shortly.');
        setPaymentStatus('pending');

        // Poll every 2 seconds for successful payment
        const pollInterval = setInterval(async () => {
          try {
            const retryResponse = await verifyPayment(sessionId);
            if (retryResponse?.data?.status === 'success') {
              clearInterval(pollInterval);
              setPaymentStatus('success');
              setMessage('Payment successful! Redirecting...');
              setTimeout(() => navigate('/dashboard'), 2000);
            }
          } catch (err) {
            logger.error('Poll error:', err);
          }
        }, 2000);
      } else {
        setPaymentStatus('error');
        setMessage('Payment verification failed. Please contact support.');
        logger.error('Verification status:', response);
      }
    } catch (error) {
      logger.error('Verification error:', error);
      setPaymentStatus('error');
      setMessage('Payment verification failed. Please contact support.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navbar */}
      <header className="bg-card/90 dark:bg-card/95 backdrop-blur border-b border-border sticky top-0 z-30 shadow-sm">
        <div className="px-4 sm:px-6 py-3 sm:py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <button
              onClick={() => navigate('/pricing')}
              className="inline-flex items-center gap-2 rounded-lg p-2 text-muted-foreground hover:bg-secondary transition-colors"
              title="Back to pricing"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-medium">Back</span>
            </button>
            <div className="flex-1 text-center px-4">
              <h1 className="text-lg sm:text-xl font-bold text-foreground">Checkout</h1>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-1">
              {selectedPlan.name} Plan
            </h1>
            <p className="text-sm text-gray-600">
              {selectedPlan.credits_per_month ? `${selectedPlan.credits_per_month.toLocaleString()} credits / month` : 'Custom plan'}
            </p>
            <div className="mt-2 inline-block bg-yellow-100 text-yellow-800 px-3 py-1 rounded text-xs font-medium">
              Test Mode - No real charges
            </div>
          </div>

          {/* Payment Status Messages */}
          {paymentStatus === 'success' && (
            <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="font-semibold text-sm">{message}</p>
                  <p className="text-xs mt-0.5">Redirecting to dashboard...</p>
                </div>
              </div>
            </div>
          )}

          {paymentStatus === 'error' && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <p className="text-sm">{message}</p>
              </div>
            </div>
          )}

          {validationError && (
            <div className="mb-4 bg-orange-50 border border-orange-200 text-orange-700 px-4 py-3 rounded-lg">
              <p className="text-sm font-medium">{validationError}</p>
            </div>
          )}

          {/* Payment Form Card */}
          <div className="bg-white shadow-sm rounded-lg border border-slate-200 p-6">
            {/* Billing Cycle Selector (only for non-enterprise) */}
            {planId !== 'enterprise' && (
              <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-900 mb-3">Billing Cycle</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setBillingCycle('monthly')}
                    className={`p-3 rounded-lg border-2 transition-all ${billingCycle === 'monthly'
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                  >
                    <div className="font-semibold text-gray-900">Monthly</div>
                    <div className="text-xs text-gray-600">$29/mo or $99/mo</div>
                  </button>
                  <button
                    onClick={() => setBillingCycle('annual')}
                    className={`p-3 rounded-lg border-2 transition-all ${billingCycle === 'annual'
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                  >
                    <div className="font-semibold text-gray-900">Annual</div>
                    <div className="text-xs text-green-600 font-medium">Save 20%</div>
                  </button>
                </div>
              </div>
            )}

            {/* Enterprise Custom Credits Input */}
            {planId === 'enterprise' && (
              <div className="mb-6 p-4 bg-purple-50 rounded-lg border border-purple-200">
                <label className="block text-sm font-semibold text-gray-900 mb-3">
                  Custom Credits (Annual)
                </label>
                <input
                  type="number"
                  min={ENTERPRISE_CREDITS_MIN}
                  max={ENTERPRISE_CREDITS_MAX}
                  step="100"
                  value={customCredits}
                  onChange={(e) => setCustomCredits(parseInt(e.target.value) || 5000)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
                <p className="text-xs text-gray-600 mt-2">
                  Enter a value between {ENTERPRISE_CREDITS_MIN.toLocaleString()} and {ENTERPRISE_CREDITS_MAX.toLocaleString()} credits (annual plan only)
                </p>
              </div>
            )}

            {/* Plan Summary */}
            <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
              <h3 className="font-semibold text-gray-900 mb-2 text-sm">Plan Summary</h3>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-600">Plan:</span>
                  <span className="font-semibold text-gray-900">{selectedPlan.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Billing Cycle:</span>
                  <span className="font-semibold text-gray-900">
                    {planId === 'enterprise' ? 'Annual (20% off)' : (billingCycle === 'annual' ? 'Annual (20% off)' : 'Monthly')}
                  </span>
                </div>
                {planId !== 'enterprise' && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Credits:</span>
                    <span className="font-semibold text-blue-600">{selectedPlan.credits_per_month?.toLocaleString()}/month</span>
                  </div>
                )}
                {planId === 'enterprise' && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Custom Credits:</span>
                    <span className="font-semibold text-blue-600">{customCredits.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold pt-1 border-t border-blue-200">
                  <span className="text-gray-900">Total Price:</span>
                  <span className="text-blue-600">${getDisplayPrice()}</span>
                </div>
                {planId !== 'enterprise' && billingCycle === 'annual' && (
                  <div className="flex justify-between text-green-600 font-semibold pt-1 border-t border-green-200">
                    <span>Annual Savings:</span>
                    <span>${planId === 'starter' ? '69.00' : '239.00'}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Amount Display (read-only) */}
            <div className="mb-6">
              <label className="block text-xs font-medium text-gray-700 mb-2">
                Amount to Pay
              </label>
              <div className="relative">
                <span className="absolute left-4 top-2.5 text-gray-500 text-base">$</span>
                <input
                  type="text"
                  value={getDisplayPrice()}
                  disabled
                  className="w-full pl-8 pr-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-lg font-semibold text-gray-700 cursor-not-allowed"
                />
              </div>
              <p className="mt-1.5 text-xs text-gray-500">
                {planId === 'enterprise'
                  ? `Annual charge for ${customCredits.toLocaleString()} custom credits`
                  : `${billingCycle === 'annual' ? 'Annual' : 'Monthly'} charge for ${selectedPlan.name}`}
              </p>
            </div>

            {/* Checkout Button */}
            {paymentStatus !== 'success' && (
              <button
                onClick={handleCheckout}
                disabled={loading || validationError}
                className={`w-full py-2.5 px-4 rounded-lg font-semibold text-white text-sm transition-colors mb-3 ${loading || validationError
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
                  }`}
              >
                {loading ? 'Processing...' : `Pay $${getDisplayPrice()} Now`}
              </button>
            )}

            {/* Test Cards Info */}
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <h3 className="font-semibold text-blue-900 mb-2 text-xs">Test Cards (Sandbox)</h3>
              <ul className="text-xs text-blue-800 space-y-1">
                <li>Success: <code className="bg-white px-2 py-0.5 rounded text-[11px]">4242 4242 4242 4242</code></li>
                <li>Any future expiry date, any 3-digit CVC</li>
              </ul>
            </div>
          </div>

          {/* Back Button */}
          <div className="mt-4 text-center">
            <button
              onClick={() => navigate('/pricing')}
              className="text-indigo-600 hover:text-indigo-700 font-medium text-sm"
            >
              ← Back to Plans
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
