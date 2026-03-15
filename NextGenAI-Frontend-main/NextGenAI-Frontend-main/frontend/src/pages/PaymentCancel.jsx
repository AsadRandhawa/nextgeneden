/**
 * Payment Cancel Page
 * Displayed when user cancels payment on Stripe
 * 
 * Route: /billing/cancel
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { XCircle } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';

const PaymentCancel = () => {
  const navigate = useNavigate();
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center px-4 py-6 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-slate-900 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-8 text-center">
          {/* Error Icon */}
          <div className="flex justify-center mb-4">
            <XCircle className="w-16 h-16 text-amber-500" />
          </div>
          
          {/* Title and Message */}
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Payment Cancelled
          </h1>
          
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            You cancelled the payment process. Your subscription was not updated.
          </p>

          {/* Info Box */}
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6 text-left">
            <h3 className="font-semibold text-amber-900 dark:text-amber-200 mb-2">What Happened?</h3>
            <p className="text-sm text-amber-800 dark:text-amber-300">
              You were redirected from Stripe Checkout without completing your payment. 
              No charges were made to your account. You remain on your current plan.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={() => navigate('/pricing')}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
            >
              Return to Plans
            </button>
            
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full bg-slate-200 dark:bg-slate-600 hover:bg-slate-300 dark:hover:bg-slate-500 text-slate-900 dark:text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
            >
              Go to Dashboard
            </button>
          </div>

          {/* Details Toggle */}
          <div className="mt-6 border-t border-gray-200 pt-4">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              {showDetails ? '▼ Hide' : '▶ Show'} Troubleshooting Tips
            </button>

            {showDetails && (
              <div className="mt-4 bg-gray-50 rounded-lg p-4 text-left text-sm text-gray-700 space-y-3">
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Why might this happen?</h4>
                  <ul className="list-disc list-inside space-y-1 text-gray-600">
                    <li>You clicked the back button during checkout</li>
                    <li>Your browser was closed or navigated away</li>
                    <li>Connection was lost</li>
                    <li>You decided not to proceed with the upgrade</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">What's next?</h4>
                  <ul className="list-disc list-inside space-y-1 text-gray-600">
                    <li>No charges were made - your card is safe</li>
                    <li>Try upgrading again from the Plans page</li>
                    <li>Use test card: 4242 4242 4242 4242 (sandbox)</li>
                    <li>Contact support if you need help</li>
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Contact Support */}
          <div className="mt-6 text-xs text-gray-500 border-t border-gray-200 pt-4">
            <p>
              Having trouble?{' '}
              <a href="mailto:support@nxtgenai.com" className="text-blue-600 hover:text-blue-700 font-medium">
                Contact Support
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentCancel;
