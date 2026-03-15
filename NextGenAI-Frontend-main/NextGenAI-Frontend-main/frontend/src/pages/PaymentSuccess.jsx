/**
 * Payment Success Page
 * Displayed after user completes payment on Stripe and is redirected back
 *
 * Route: /billing/success?session_id=...
 *
 * Uses polling to wait for Stripe webhook to confirm payment; falls back to
 * verify response or auto-redirect so user always reaches dashboard.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyPayment } from '../api/payments';
import { waitForPaymentConfirmation } from '../utils/paymentConfirmation';
import { CheckCircle, AlertCircle, Loader } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import logger from '../utils/logger';

const REDIRECT_DELAY_MS = 2500;
const PENDING_REDIRECT_MS = 5000;

/** Normalize subscription from API. Backend: { status, subscription: { payment_status, is_active, ... } } */
function getSubscriptionFromVerify(response) {
  return response?.subscription ?? response?.data?.subscription ?? response?.data ?? response;
}

/** Match GET /payment/subscription: payment_status === "succeeded" && is_active === true */
function isSubscriptionSuccess(sub) {
  return sub?.payment_status === 'succeeded' && sub?.is_active === true;
}

const PaymentSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const timersRef = useRef({});

  const [status, setStatus] = useState('confirming');
  const [message, setMessage] = useState('Confirming your payment...');
  const [subscription, setSubscription] = useState(null);
  const [sessionId, setSessionId] = useState('');
  const [countdown, setCountdown] = useState(Math.ceil(REDIRECT_DELAY_MS / 1000));
  const [attemptNumber, setAttemptNumber] = useState(0);

  const redirectToDashboard = () => {
    navigate('/dashboard', { replace: true, state: { fromPaymentSuccess: true } });
  };

  useEffect(() => {
    const sid = searchParams.get('session_id');
    setSessionId(sid);

    if (!sid) {
      setStatus('error');
      setMessage('No payment session found. Please try again.');
      return;
    }

    const clearTimers = () => {
      if (timersRef.current.redirect) clearTimeout(timersRef.current.redirect);
      if (timersRef.current.countdown) clearInterval(timersRef.current.countdown);
      if (timersRef.current.pendingRedirect) clearTimeout(timersRef.current.pendingRedirect);
      timersRef.current = {};
    };

    const confirmPayment = async () => {
      try {
        logger.info('Step 1: Verifying Stripe session...');
        const verifyResponse = await verifyPayment(sid);
        const paymentStatus = verifyResponse?.data?.status ?? verifyResponse?.status;
        const initialSubscription = getSubscriptionFromVerify(verifyResponse);

        if (paymentStatus === 'failed') {
          setStatus('error');
          setMessage('Payment failed. Please try again or contact support.');
          return;
        }

        // If verify already says success, treat as success and redirect
        if (initialSubscription && isSubscriptionSuccess(initialSubscription)) {
          logger.info('✓ Payment already confirmed by verify response');
          setStatus('success');
          setMessage('Payment successful! Your subscription is now active.');
          setSubscription(initialSubscription);
          timersRef.current.redirect = setTimeout(redirectToDashboard, REDIRECT_DELAY_MS);
          timersRef.current.countdown = setInterval(() => {
            setCountdown((prev) => {
              if (prev <= 1) {
                if (timersRef.current.countdown) clearInterval(timersRef.current.countdown);
                timersRef.current.countdown = null;
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
          return;
        }

        setMessage('Confirming payment with server...');
        const confirmed = await waitForPaymentConfirmation({
          maxAttempts: 8,
          delayMs: 1200,
          onAttempt: (attempt) => setAttemptNumber(attempt),
        });

        if (confirmed && isSubscriptionSuccess(confirmed)) {
          logger.info('✓ Payment confirmed by webhook');
          setStatus('success');
          setMessage('Payment successful! Your subscription is now active.');
          setSubscription(confirmed);
          timersRef.current.redirect = setTimeout(redirectToDashboard, REDIRECT_DELAY_MS);
          timersRef.current.countdown = setInterval(() => {
            setCountdown((prev) => {
              if (prev <= 1) {
                if (timersRef.current.countdown) clearInterval(timersRef.current.countdown);
                timersRef.current.countdown = null;
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
          return;
        }

        // Pending: show message and auto-redirect so user is never stuck
        logger.warn('Webhook not confirmed yet; redirecting to dashboard');
        setStatus('pending');
        setMessage('Payment received. Your subscription may take a moment to activate.');
        if (initialSubscription) setSubscription(initialSubscription);
        timersRef.current.pendingRedirect = setTimeout(redirectToDashboard, PENDING_REDIRECT_MS);
      } catch (error) {
        logger.error('Payment confirmation error:', error);
        setStatus('error');
        setMessage('Failed to confirm payment. You can go to the dashboard to check your subscription.');
      }
    };

    confirmPayment();
    return clearTimers;
  }, [searchParams, navigate]);

  const cardClass = 'bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center px-4 py-8 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        {/* ✅ Success State */}
        {status === 'success' && (
          <div className={cardClass}>
            <div className="bg-gradient-to-br from-emerald-500 to-green-600 px-8 pt-10 pb-8 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm mb-4">
                <CheckCircle className="w-12 h-12 text-white" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-white mb-1">Thank you!</h1>
              <p className="text-emerald-100 text-sm">Your payment was successful</p>
            </div>
            <div className="p-8">
              {subscription && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-600 p-5 mb-6">
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">Your plan</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Plan</span>
                      <span className="font-medium text-slate-900 dark:text-white capitalize">{subscription.plan}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Billing</span>
                      <span className="font-medium text-slate-900 dark:text-white capitalize">{subscription.billing_cycle}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Credits available</span>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {subscription.credits_remaining?.toLocaleString() ?? '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Renewal</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {subscription.renewal_date ? new Date(subscription.renewal_date).toLocaleDateString() : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              <button
                onClick={() => navigate('/dashboard', { replace: true, state: { fromPaymentSuccess: true } })}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-sm"
              >
                Go to Dashboard
              </button>
              <p className="text-center text-slate-500 dark:text-slate-400 text-sm mt-4">
                Redirecting in <span className="font-medium text-slate-700 dark:text-slate-300">{countdown}</span> second{countdown !== 1 ? 's' : ''}…
              </p>
            </div>
          </div>
        )}

        {/* ⏳ Pending — payment received, redirecting */}
        {status === 'pending' && (
          <div className={cardClass}>
            <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 px-8 pt-10 pb-8 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm mb-4">
                <Loader className="w-12 h-12 text-white animate-spin" />
              </div>
              <h1 className="text-2xl font-bold text-white mb-1">Almost there</h1>
              <p className="text-indigo-100 text-sm">Payment received. Activating your plan…</p>
            </div>
            <div className="p-8">
              {subscription && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-600 p-4 mb-6 text-sm">
                  <p className="text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-900 dark:text-white capitalize">{subscription.plan}</span>
                    {' · '}
                    <span>{subscription.credits_per_month?.toLocaleString()} credits/month</span>
                  </p>
                </div>
              )}
              <p className="text-slate-500 dark:text-slate-400 text-sm text-center mb-6">
                You’ll be redirected to your dashboard in a few seconds.
              </p>
              <button
                onClick={() => navigate('/dashboard', { replace: true, state: { fromPaymentSuccess: true } })}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors"
              >
                Go to Dashboard Now
              </button>
            </div>
          </div>
        )}

        {/* 🔄 Confirming — checking with server */}
        {status === 'confirming' && (
          <div className={cardClass}>
            <div className="px-8 pt-10 pb-6 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-indigo-100 dark:bg-indigo-900/30 mb-6">
                <Loader className="w-10 h-10 text-indigo-600 dark:text-indigo-400 animate-spin" />
              </div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Confirming your payment</h1>
              <p className="text-slate-600 dark:text-slate-400 text-sm mb-6">{message}</p>
              <div className="flex justify-center gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      i <= attemptNumber ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-600'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-3">
                Step {attemptNumber || 1} of 8 · Please wait
              </p>
            </div>
            <div className="px-8 pb-10">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-600 p-4 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  We’re verifying your payment with our server. This usually takes a few seconds.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ✗ Error State */}
        {status === 'error' && (
          <div className={cardClass}>
            <div className="bg-gradient-to-br from-red-500 to-rose-600 px-8 pt-10 pb-8 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm mb-4">
                <AlertCircle className="w-12 h-12 text-white" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-white mb-1">Something went wrong</h1>
              <p className="text-rose-100 text-sm">{message}</p>
            </div>
            <div className="p-8">
              <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 mb-6 text-left">
                <p className="text-sm font-medium text-amber-900 dark:text-amber-200 mb-2">What you can do:</p>
                <ul className="text-sm text-amber-800 dark:text-amber-300 space-y-1">
                  <li>• Check your email for a payment confirmation</li>
                  <li>• Wait a minute and refresh this page</li>
                  <li>• Contact support if it still doesn’t work</li>
                </ul>
              </div>
              <div className="space-y-3">
                <button
                  onClick={() => window.location.reload()}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors"
                >
                  Try again
                </button>
                <button
                  onClick={() => navigate('/dashboard', { replace: true, state: { fromPaymentSuccess: true } })}
                  className="w-full bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-medium py-2.5 px-4 rounded-xl transition-colors"
                >
                  Go to Dashboard
                </button>
                <button
                  onClick={() => navigate('/pricing')}
                  className="w-full text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-sm font-medium py-2"
                >
                  Back to plans
                </button>
              </div>
              {sessionId && (
                <p className="text-xs text-slate-400 mt-4 text-center">
                  Reference: <code className="bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded">{sessionId}</code>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentSuccess;
