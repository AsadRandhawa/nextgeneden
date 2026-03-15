import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Check, Download, ArrowRight, AlertCircle } from 'lucide-react';
import { PLANS } from '../config/plansConfig';

const BillingPage = () => {
  const navigate = useNavigate();
  const [currentPlan] = useState('business');
  const [billingCycle, setBillingCycle] = useState('monthly');

  const currentPlanData = PLANS[currentPlan];
  const plans = Object.values(PLANS);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        {/* Header */}
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-blue-100 rounded-lg p-3">
              <CreditCard className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Billing & Subscription</h1>
              <p className="text-slate-600 mt-1">Manage your subscription and payment methods</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Current Plan Section */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl border-2 border-indigo-200 p-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-2">Current Plan</h2>
                <p className="text-3xl font-bold text-indigo-600">{currentPlanData.name}</p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Monthly Credits</span>
                  <span className="font-bold text-slate-900">{currentPlanData.monthlyCredits}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Status</span>
                  <span className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-semibold">
                    <Check className="w-4 h-4" /> Active
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Next Billing</span>
                  <span className="font-semibold text-slate-900">March 12, 2026</span>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 space-y-2">
                <button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                  Change Plan
                </button>
                <button className="w-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-semibold py-2 px-4 rounded-lg transition-colors">
                  Cancel Subscription
                </button>
              </div>
            </div>
          </div>

          {/* Other Plans */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Compare All Plans</h2>
                <p className="text-slate-600">Upgrade or downgrade your subscription anytime</p>
              </div>

              {/* Billing Cycle Toggle */}
              <div className="flex items-center gap-4 bg-slate-100 p-1 rounded-lg w-fit">
                <button
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-2 rounded-md font-semibold transition-colors ${
                    billingCycle === 'monthly'
                      ? 'bg-white text-indigo-600 shadow'
                      : 'text-slate-600'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setBillingCycle('annual')}
                  className={`px-4 py-2 rounded-md font-semibold transition-colors ${
                    billingCycle === 'annual'
                      ? 'bg-white text-indigo-600 shadow'
                      : 'text-slate-600'
                  }`}
                >
                  Annual
                  <span className="ml-2 inline-flex items-center px-2 py-0.5 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                    Save 20%
                  </span>
                </button>
              </div>

              {/* Plans Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plans.map(plan => {
                  const pricing = plan.pricing[billingCycle];
                  const isCurrent = plan.id === currentPlan;

                  return (
                    <div
                      key={plan.id}
                      className={`border-2 rounded-xl p-6 transition-all ${
                        isCurrent
                          ? 'border-indigo-500 bg-indigo-50'
                          : 'border-slate-200 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                          <p className="text-sm text-slate-600">{plan.description}</p>
                        </div>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                            <Check className="w-3 h-3" /> Current
                          </span>
                        )}
                      </div>

                      <div className="mb-4">
                        <div className="text-3xl font-bold text-slate-900">
                          ${pricing.price.toFixed(2)}
                        </div>
                        <p className="text-sm text-slate-600">
                          {billingCycle === 'annual' && pricing.savings && (
                            <>Save ${pricing.savings.toFixed(2)}/year</>
                          )}
                          {billingCycle === 'monthly' && `/ month`}
                        </p>
                      </div>

                      <div className="mb-6 space-y-2">
                        <div className="flex items-center gap-2 text-slate-700 text-sm">
                          <Check className="w-4 h-4 text-green-600 flex-shrink-0" />
                          {plan.monthlyCredits} credits/month
                        </div>
                        {plan.features && plan.features.map(feature => (
                          <div key={feature} className="flex items-center gap-2 text-slate-700 text-sm">
                            <Check className="w-4 h-4 text-green-600 flex-shrink-0" />
                            {feature}
                          </div>
                        ))}
                      </div>

                      <button
                        className={`w-full py-2 px-4 rounded-lg font-semibold transition-colors ${
                          isCurrent
                            ? 'bg-slate-200 text-slate-600 cursor-default'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        }`}
                        disabled={isCurrent}
                      >
                        {isCurrent ? 'Current Plan' : 'Switch Plan'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-slate-900 mb-6">Payment Methods</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Saved Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900">Visa •••• 4242</h3>
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                  <Check className="w-3 h-3" /> Default
                </span>
              </div>
              <p className="text-sm text-slate-600 mb-4">Expires 04/28</p>
              <div className="flex gap-2">
                <button className="flex-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-semibold py-2 px-4 rounded-lg transition-colors">
                  Edit
                </button>
                <button className="flex-1 bg-white border border-red-200 hover:bg-red-50 text-red-600 font-semibold py-2 px-4 rounded-lg transition-colors">
                  Remove
                </button>
              </div>
            </div>

            {/* Add New Card */}
            <div className="bg-white rounded-xl border-2 border-dashed border-slate-300 p-6 flex items-center justify-center">
              <button className="text-center space-y-2">
                <CreditCard className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-slate-900 font-semibold">Add Payment Method</div>
                <p className="text-sm text-slate-600">Add a new card or payment method</p>
              </button>
            </div>
          </div>
        </div>

        {/* Billing History */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-slate-900 mb-6">Billing History</h2>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Date</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Description</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Amount</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Status</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700"></th>
                </tr>
              </thead>
              <tbody>
                {[
                  { date: 'Mar 12, 2024', desc: 'Business Plan', amount: 99.00, status: 'Paid' },
                  { date: 'Feb 12, 2024', desc: 'Business Plan', amount: 99.00, status: 'Paid' },
                  { date: 'Jan 12, 2024', desc: 'Business Plan', amount: 99.00, status: 'Paid' },
                ].map((invoice, idx) => (
                  <tr key={idx} className="border-b border-slate-200 hover:bg-slate-50">
                    <td className="px-6 py-4 text-sm text-slate-900">{invoice.date}</td>
                    <td className="px-6 py-4 text-sm text-slate-600">{invoice.desc}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-slate-900">${invoice.amount.toFixed(2)}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                        <Check className="w-3 h-3" /> {invoice.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <button className="text-indigo-600 hover:text-indigo-700 flex items-center gap-1 font-semibold">
                        <Download className="w-4 h-4" /> Invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Help Section */}
        <div className="mt-12 bg-blue-50 border border-blue-200 rounded-xl p-6">
          <div className="flex gap-4">
            <AlertCircle className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-blue-900 mb-1">Need Help with Billing?</h3>
              <p className="text-blue-700 text-sm mb-3">
                Have questions about your subscription? Our team is here to help.
              </p>
              <button className="text-blue-700 hover:text-blue-800 font-semibold flex items-center gap-1 text-sm">
                Contact Support <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingPage;
