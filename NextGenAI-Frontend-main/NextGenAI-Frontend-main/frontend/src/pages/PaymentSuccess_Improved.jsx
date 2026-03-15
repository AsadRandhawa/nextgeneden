import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyPayment, getSubscriptionStatus } from '../api/payments';
import { waitForPaymentConfirmation } from '../utils/paymentConfirmation';
import { CheckCircle, AlertCircle, Loader } from 'lucide-react';
import logger from '../utils/logger';

const PaymentSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [status, setStatus] = useState('confirming'); // confirming, success, pending, error
  const [message, setMessage] = useState('Confirming your payment...');
  const [subscription, setSubscription] = useState(null);
  const [sessionId, setSessionId] = useState('');
  const [countdown, setCountdown] = useState(5);
  const [attemptNumber, setAttemptNumber] = useState(0);

  // Confirm payment when page loads
  useEffect(() => {
    const confirmPayment = async () => {
      const sid = searchParams.get('session_id');
      setSessionId(sid);
      
      if (!sid) {
        setStatus('error');
        setMessage('No payment session found. Please try again.');
        return;
      }

      try {
        // Step 1: Verify the Stripe session
        logger.info('Step 1: Verifying Stripe session...');
        const verifyResponse = await verifyPayment(sid);
        const paymentStatus = verifyResponse?.data?.status || verifyResponse?.status;
        const initialSubscription = verifyResponse?.data?.subscription || verifyResponse?.subscription;

        if (paymentStatus === 'failed') {
          setStatus('error');
          setMessage('Payment failed. Please try again or contact support.');
          return;
        }

        // Step 2: Poll subscription endpoint for webhook confirmation
        logger.info('Step 2: Waiting for webhook confirmation...');
        setMessage('Confirming payment with webhook...');

        const confirmed = await waitForPaymentConfirmation({
          maxAttempts: 20,
          delayMs: 500,
          onAttempt: (attempt, paymentStatus, isActive) => {
            setAttemptNumber(attempt);
            logger.debug(`Attempt ${attempt}/20: payment_status=${paymentStatus}, is_active=${isActive}`);
          }
        });

        // Step 3: Handle result
        if (confirmed && confirmed.is_active && confirmed.payment_status === 'succeeded') {
          // ✓ Payment confirmed!
          logger.info('✓ Payment confirmed by webhook!');
          setStatus('success');
          setMessage('Payment successful! Your subscription is now active.');
          setSubscription(confirmed);

          // Redirect after 3 seconds
          const redirectTimer = setTimeout(() => {
            navigate('/dashboard');
          }, 3000);

          // Countdown display
          const countdownTimer = setInterval(() => {
            setCountdown((prev) => {
              if (prev <= 1) {
                clearInterval(countdownTimer);
                return 0;
              }
              return prev - 1;
            });
          }, 1000);

          return () => {
            clearTimeout(redirectTimer);
            clearInterval(countdownTimer);
          };
        } else {
          // Timeout waiting for webhook
          logger.warn('Timeout waiting for webhook confirmation');
          setStatus('pending');
          setMessage('Payment is being processed. This may take a moment...');
          
          // Still show the initial subscription data if available
          if (initialSubscription) {
            setSubscription(initialSubscription);
          }

          // Offer retry after 5 seconds
          const retryTimer = setTimeout(() => {
            setMessage('Still processing... Check your email for confirmation.');
          }, 5000);

          return () => clearTimeout(retryTimer);
        }
      } catch (error) {
        logger.error('Payment confirmation error:', error);
        setStatus('error');
        setMessage('Failed to confirm payment. Please contact support.');
      }
    };

    confirmPayment();
  }, [searchParams, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex items-center justify-center px-4 py-6">
      <div className="w-full max-w-md">
        
        {/* ✓ Success State */}
        {status === 'success' && (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <div className="flex justify-center mb-4">
              <CheckCircle className="w-16 h-16 text-green-500" />
            </div>
            
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Payment Successful!
            </h1>
            
            <p className="text-gray-600 mb-6">
              {message}
            </p>

            {subscription && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 text-left">
                <h3 className="font-semibold text-green-900 mb-3">Your Subscription</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-green-700">Plan:</span>
                    <span className="font-semibold text-green-900 capitalize">
                      {subscription.plan}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-green-700">Billing Cycle:</span>
                    <span className="font-semibold text-green-900 capitalize">
                      {subscription.billing_cycle}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-green-700">Credits/Month:</span>
                    <span className="font-semibold text-green-900">
                      {subscription.credits_per_month?.toLocaleString() || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-green-700">Available Credits:</span>
                    <span className="font-semibold text-green-900">
                      {subscription.credits_remaining?.toLocaleString() || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-green-700">Renewal Date:</span>
                    <span className="font-semibold text-green-900">
                      {subscription.renewal_date 
                        ? new Date(subscription.renewal_date).toLocaleDateString()
                        : 'N/A'
                      }
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
              >
                Go to Dashboard
              </button>
              
              <p className="text-xs text-gray-500">
                Redirecting in {countdown} seconds...
              </p>
            </div>
          </div>
        )}

        {/* ⏳ Pending/Processing State */}
        {status === 'pending' && (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <div className="flex justify-center mb-4">
              <Loader className="w-12 h-12 text-blue-500 animate-spin" />
            </div>
            
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Processing Payment
            </h1>
            
            <p className="text-gray-600 mb-6">
              {message}
            </p>

            {subscription && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 text-left text-sm">
                <p className="text-blue-900 font-medium mb-2">Subscription Details:</p>
                <p className="text-blue-700">Plan: <span className="font-semibold capitalize">{subscription.plan}</span></p>
                <p className="text-blue-700">Credits: <span className="font-semibold">{subscription.credits_per_month?.toLocaleString()}</span></p>
              </div>
            )}

            <div className="text-sm text-gray-500 mb-4">
              <p>Confirmation attempts: {attemptNumber}/20</p>
              <p>This may take a few moments. Please don't close this page.</p>
            </div>

            <button
              onClick={() => navigate('/dashboard')}
              className="w-full bg-gray-300 hover:bg-gray-400 text-gray-900 font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
            >
              Continue to Dashboard
            </button>
          </div>
        )}

        {/* 🔄 Confirming State */}
        {status === 'confirming' && (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <div className="flex justify-center mb-4">
              <Loader className="w-12 h-12 text-blue-500 animate-spin" />
            </div>
            
            <h1 className="text-xl font-bold text-gray-900 mb-2">
              Confirming Payment
            </h1>
            
            <p className="text-gray-600">
              {message}
            </p>
            
            <div className="mt-4 text-xs text-gray-500">
              <p>Please wait while we verify your payment...</p>
            </div>
          </div>
        )}

        {/* ✗ Error State */}
        {status === 'error' && (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <div className="flex justify-center mb-4">
              <AlertCircle className="w-16 h-16 text-red-500" />
            </div>
            
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Payment Failed
            </h1>
            
            <p className="text-gray-600 mb-6">
              {message}
            </p>

            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-left">
              <p className="text-sm text-red-800">
                <strong>What to do:</strong>
                <ul className="mt-2 space-y-1 text-red-700 ml-4">
                  <li>• Check your email for payment confirmation</li>
                  <li>• Wait a few minutes and refresh this page</li>
                  <li>• Contact support if the problem persists</li>
                </ul>
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => window.location.reload()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
              >
                Retry
              </button>
              
              <button
                onClick={() => navigate('/pricing')}
                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-900 font-semibold py-2.5 px-4 rounded-lg transition-colors"
              >
                Back to Plans
              </button>

              <button
                onClick={() => navigate('/dashboard')}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-900 font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                Go to Dashboard
              </button>
            </div>

            {sessionId && (
              <p className="text-xs text-gray-500 mt-4">
                Session ID: <code className="bg-gray-100 px-2 py-1 rounded">{sessionId}</code>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentSuccess;
