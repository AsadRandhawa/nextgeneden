/**
 * CreditDisplay Component (V2)
 * Shows user's current credits and plan information
 */

import React, { memo } from 'react';
import { Coins, Zap, TrendingUp, Calendar, Percent } from 'lucide-react';
import { getPlanById } from '../config/plansConfig';

const CreditDisplay = memo(({ 
  credits, 
  plan, 
  onUpgradeClick,
  subscription = null 
}) => {
  const planInfo = getPlanById(plan);
  
  // Check if loading (null credits)
  const isLoading = credits === null;
  
  // Check if unlimited (for premium plans)
  const isUnlimited = credits === 'unlimited' || credits === '∞';
  
  // Determine credit level for color coding
  const getCreditStatus = () => {
    if (isLoading) return 'high'; 
    if (isUnlimited) return 'unlimited';
    if (credits <= 0) return 'empty';
    if (credits <= 5) return 'low';
    if (credits <= 10) return 'medium';
    return 'high';
  };

  const creditStatus = getCreditStatus();

  const statusColors = {
    unlimited: 'bg-purple-50 border-purple-200 text-purple-700',
    empty: 'bg-red-50 border-red-200 text-red-700',
    low: 'bg-orange-50 border-orange-200 text-orange-700',
    medium: 'bg-yellow-50 border-yellow-200 text-yellow-700',
    high: 'bg-green-50 border-green-200 text-green-700'
  };

  const badgeColors = {
    gray: 'bg-gray-100 text-gray-700',
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
    amber: 'bg-amber-100 text-amber-700'
  };

  // Format renewal date if available
  const formatRenewalDate = (dateStr) => {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return null;
    }
  };

  const renewalDate = subscription?.renewal_date ? formatRenewalDate(subscription.renewal_date) : null;
  const billingCycle = subscription?.billing_cycle;
  const discount = subscription?.discount_percentage;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Coins className="w-5 h-5 text-yellow-500" />
          <span className="font-semibold text-slate-900">Your Credits</span>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${badgeColors[planInfo.color] || badgeColors.gray}`}>
          {planInfo.name}
        </span>
      </div>

      {/* Credits Display */}
      <div className={`flex items-center justify-between p-4 rounded-xl border ${statusColors[creditStatus]}`}>
        <div>
          <div className="text-3xl font-bold">
            {isLoading ? (
              <div className="animate-pulse bg-slate-300 h-10 w-16 rounded"></div>
            ) : isUnlimited ? '∞' : credits}
          </div>
          <div className="text-sm mt-1">
            {isLoading ? 'Loading...' : isUnlimited ? 'Unlimited credits' : 'Credits remaining'}
          </div>
        </div>
        <div className="inline-flex items-center justify-center rounded-xl bg-white/60 p-2">
          <Zap className="w-7 h-7 opacity-60" />
        </div>
      </div>

      {/* Subscription Details */}
      {subscription && (
        <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
          <div className="space-y-2">
            {billingCycle && (
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Billing:</span>
                <span className="font-medium text-slate-900 capitalize">
                  {billingCycle === 'annual' ? 'Annual' : 'Monthly'}
                </span>
              </div>
            )}
            {renewalDate && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-slate-600">
                  <Calendar className="w-3 h-3" />
                  <span>Next renewal:</span>
                </div>
                <span className="font-medium text-slate-900">{renewalDate}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Low Credits Warning */}
      {!isLoading && !isUnlimited && credits > 0 && credits <= 5 && (
        <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-blue-900 font-medium">Running low on credits?</p>
              <button
                onClick={onUpgradeClick}
                className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-700 underline"
              >
                View Plans →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* No Credits Alert */}
      {!isLoading && !isUnlimited && credits === 0 && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-center">
          <p className="text-sm text-red-900 font-semibold">No credits remaining!</p>
          <button
            onClick={onUpgradeClick}
            className="mt-2 px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors"
          >
            Upgrade Now
          </button>
        </div>
      )}
    </div>
  );
});

CreditDisplay.displayName = 'CreditDisplay';

export default CreditDisplay;