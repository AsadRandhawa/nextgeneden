import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Check, Zap, Crown, Star, ChevronLeft, LogOut, AlertCircle, X, Building2 } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { getAllPlans, getPlanById, getPlanPrice, calculateEnterprisePrice, getPlanHierarchy, ENTERPRISE_CREDITS_MIN, ENTERPRISE_CREDITS_MAX } from '../config/plansConfig';
import { getPlans, getSubscription } from '../api/payments';
import { logoutUser } from '../api/auth';
import { clearAuthCache } from '../components/ProtectedRoute';
import logger from '../utils/logger';

const Pricing = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentPlan, setCurrentPlan] = useState(null);
  const [currentBillingCycle, setCurrentBillingCycle] = useState(null);
  const [currentCredits, setCurrentCredits] = useState(0);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState('annual'); // 'monthly' or 'annual'
  const [enterpriseCredits, setEnterpriseCredits] = useState(5000);
  const [showModal, setShowModal] = useState(false);
  const [modalMessage, setModalMessage] = useState('');

  // Enterprise is annual-only: show only when Annual is selected
  const localPlans = billingCycle === 'annual'
    ? getAllPlans()
    : getAllPlans().filter((p) => p.id !== 'enterprise');

  useEffect(() => {
    fetchUserData();
    if (location.state?.message) {
      setModalMessage(location.state.message);
      setShowModal(true);
      // Clear location state to avoid showing it again on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const fetchUserData = async () => {
    try {
      const [plansResponse, subscriptionResponse] = await Promise.all([
        getPlans(),
        getSubscription()
      ]);

      const subscription = subscriptionResponse?.data || subscriptionResponse;

      if (subscription) {
        setCurrentPlan(subscription.plan || null);
        setCurrentBillingCycle(subscription.billing_cycle || null);
        setCurrentCredits(subscription.remaining_credits || 0);
      }
    } catch (error) {
      logger.error('Error fetching user data:', error);
    } finally {
      setLoading(false);
    }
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

  const canUpgradeToPlan = (targetPlanId) => {
    if (!currentPlan) return true; // No plan = can pick any
    const currentLevel = getPlanHierarchy(currentPlan);
    const targetLevel = getPlanHierarchy(targetPlanId);
    return targetLevel > currentLevel;
  };

  const showPlanRestrictionModal = (message) => {
    setModalMessage(message);
    setShowModal(true);
  };

  const handleUpgrade = (planId) => {
    // If clicking current plan
    if (currentPlan === planId) {
      return;
    }

    // Check if user is trying to select a lower-tier plan
    if (currentPlan && !canUpgradeToPlan(planId)) {
      const currentPlanName = getPlanById(currentPlan).name;
      const targetPlanName = getPlanById(planId).name;

      showPlanRestrictionModal(`You are already on the ${currentPlanName} plan. You cannot downgrade to ${targetPlanName}. Please contact support if you wish to change your plan.`);
      return;
    }

    // Navigate to checkout with plan info
    const checkoutState = {
      planId,
      billingCycle: planId === 'enterprise' ? 'annual' : billingCycle,
    };

    if (planId === 'enterprise') {
      checkoutState.customCredits = enterpriseCredits;
    }

    navigate('/checkout', { state: checkoutState });
  };

  const getButtonText = (planId) => {
    if (currentPlan === planId) {
      return 'Current Plan';
    }

    if (currentPlan && !canUpgradeToPlan(planId)) {
      return 'Contact Support';
    }

    if (!currentPlan) {
      return 'Get Started';
    }

    return 'Upgrade Now';
  };

  const isCurrentPlan = (planId) => currentPlan === planId;

  const getPlanDisplayPrice = (plan) => {
    if (plan.id === 'enterprise') {
      const pricing = calculateEnterprisePrice(enterpriseCredits);
      return parseFloat(pricing.annual_price);
    }
    if (billingCycle === 'annual') {
      return plan.pricing.annual.price;
    }
    return plan.pricing.monthly.price;
  };

  const getPlanMonthlyEquivalent = (plan) => {
    if (plan.id === 'enterprise') {
      const pricing = calculateEnterprisePrice(enterpriseCredits);
      return pricing.monthly_equivalent;
    }
    if (billingCycle === 'annual') {
      return (plan.pricing.annual.price / 12).toFixed(2);
    }
    return plan.pricing.monthly.price;
  };

  const getPlanSavings = (plan) => {
    if (plan.id === 'enterprise') {
      const pricing = calculateEnterprisePrice(enterpriseCredits);
      return pricing.savings;
    }
    if (billingCycle === 'annual' && plan.pricing.annual) {
      return plan.pricing.annual.savings;
    }
    return 0;
  };

  const getIconForPlan = (planId) => {
    if (planId === 'starter') return <Zap className="w-8 h-8" />;
    if (planId === 'business') return <Star className="w-8 h-8" />;
    return <Building2 className="w-8 h-8" />;
  };

  const getColorForPlan = (planId) => {
    if (planId === 'starter') return {
      iconBg: 'bg-gradient-to-br from-blue-100 to-blue-200 text-blue-600',
      creditsBg: 'bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200',
      creditsIcon: 'text-blue-600',
      checkBg: 'bg-blue-100',
      checkIcon: 'text-blue-600',
      button: 'bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 hover:shadow-md',
    };
    if (planId === 'business') return {
      iconBg: 'bg-gradient-to-br from-purple-100 to-pink-200 text-purple-600',
      creditsBg: 'bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200',
      creditsIcon: 'text-purple-600',
      checkBg: 'bg-purple-100',
      checkIcon: 'text-purple-600',
      button: 'bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:from-purple-700 hover:to-pink-700 hover:shadow-md',
    };
    return {
      iconBg: 'bg-gradient-to-br from-amber-100 to-orange-200 text-amber-600',
      creditsBg: 'bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200',
      creditsIcon: 'text-amber-600',
      checkBg: 'bg-amber-100',
      checkIcon: 'text-amber-600',
      button: 'bg-gradient-to-r from-amber-600 to-orange-600 text-white hover:from-amber-700 hover:to-orange-700 hover:shadow-md',
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Plan Restriction Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-yellow-100 rounded-full">
                  <AlertCircle className="w-6 h-6 text-yellow-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900">Plan Restriction</h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mb-6">
              <p className="text-gray-700 leading-relaxed">{modalMessage}</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowModal(false);
                  window.open('mailto:support@nxtgenai.com?subject=Plan Change Request', '_blank');
                }}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-medium hover:from-purple-700 hover:to-pink-700 transition-all shadow-sm hover:shadow-md"
              >
                Contact Support
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <header className="bg-card/90 dark:bg-card/95 backdrop-blur border-b border-border sticky top-0 z-30 shadow-sm">
        <div className="px-4 sm:px-6 py-3 sm:py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <button
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-2 rounded-lg p-2 text-muted-foreground hover:bg-secondary transition-colors"
              title="Back to dashboard"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-medium">Back</span>
            </button>
            <div className="flex-1 text-center px-4">
              <h1 className="text-lg sm:text-xl font-bold text-foreground">Pricing Plans</h1>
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

      <div className="py-6 px-4 sm:px-6 lg:px-8 bg-background">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-extrabold text-foreground mb-3">
              Choose Your Plan
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl mx-auto mb-6">
              All tools are premium and categorized by tier: Starter and Advanced. Credit-based system with flexible pricing. Save 20% with annual billing.
            </p>

            {/* Billing Cycle Toggle */}
            <div className="inline-flex items-center bg-gray-100 rounded-full p-1 shadow-sm">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${billingCycle === 'monthly'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${billingCycle === 'annual'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                Annual
                <span className="bg-gradient-to-r from-green-500 to-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                  SAVE 20%
                </span>
              </button>
            </div>
            {billingCycle === 'monthly' && (
              <p className="text-xs text-gray-500 mt-2">
                Enterprise plan (custom credits) is available with Annual billing only.
              </p>
            )}

            {/* Current Status */}
            {currentPlan && (
              <div className="mt-4 inline-flex items-center gap-3 bg-white px-4 py-2 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-yellow-100 rounded">
                    <Zap className="w-3 h-3 text-yellow-600" />
                  </div>
                  <span className="font-bold text-gray-900 text-xs">
                    {currentCredits === 'unlimited' ? '∞' : currentCredits} Credits
                  </span>
                </div>
                <div className="w-px h-5 bg-gray-300"></div>
                <div className="text-xs text-gray-600">
                  Current: <span className="font-bold text-purple-600">{getPlanById(currentPlan).name}</span>
                  {currentBillingCycle && (
                    <span className="ml-1 text-gray-400">({currentBillingCycle})</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Plans Grid - 3 Plans */}
          <div className="grid md:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {localPlans.map((plan) => {
              const colors = getColorForPlan(plan.id);
              const displayPrice = getPlanDisplayPrice(plan);
              const monthlyEquiv = getPlanMonthlyEquivalent(plan);
              const savings = getPlanSavings(plan);
              const credits = plan.id === 'enterprise' ? enterpriseCredits : plan.credits_per_month;

              return (
                <div
                  key={plan.id}
                  className={`relative bg-white rounded-2xl shadow-lg overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${plan.popular ? 'ring-2 ring-purple-500 md:scale-105 md:col-span-1' : 'ring-1 ring-gray-200'
                    } ${isCurrentPlan(plan.id) ? 'ring-2 ring-green-500' : ''}`}
                >
                  {/* Popular Badge */}
                  {plan.popular && (
                    <div className="absolute -top-1 -right-1 bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-1.5 text-xs font-bold rounded-bl-xl shadow-lg">
                      MOST POPULAR
                    </div>
                  )}

                  {/* Enterprise Badge */}
                  {plan.id === 'enterprise' && (
                    <div className="absolute -top-1 -right-1 bg-gradient-to-r from-amber-500 to-orange-600 text-white px-4 py-1.5 text-xs font-bold rounded-bl-xl shadow-lg">
                      CUSTOM
                    </div>
                  )}

                  {/* Current Plan Badge */}
                  {isCurrentPlan(plan.id) && (
                    <div className="absolute top-0 left-0 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-1.5 text-xs font-bold rounded-br-xl shadow-lg">
                      ACTIVE
                    </div>
                  )}

                  <div className="p-6">
                    {/* Icon */}
                    <div className={`inline-flex p-2.5 rounded-lg mb-3 shadow-sm ${colors.iconBg}`}>
                      {getIconForPlan(plan.id)}
                    </div>

                    {/* Plan Name */}
                    <h3 className="text-2xl font-bold text-gray-900 mb-1">
                      {plan.name}
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">{plan.description}</p>

                    {/* Price Section */}
                    <div className="mb-4">
                      {plan.id === 'enterprise' ? (
                        <div>
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-3xl font-extrabold text-gray-900">
                              ${displayPrice.toLocaleString()}
                            </span>
                            <span className="text-gray-600 text-xs">/year</span>
                          </div>
                          <p className="text-xs text-gray-500">
                            ~${monthlyEquiv}/mo equivalent
                          </p>
                        </div>
                      ) : billingCycle === 'annual' ? (
                        <div>
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-3xl font-extrabold text-gray-900">
                              ${displayPrice}
                            </span>
                            <span className="text-gray-600 text-xs">/year</span>
                          </div>
                          <p className="text-xs text-gray-500">
                            ~${monthlyEquiv}/mo •
                            <span className="text-green-600 font-semibold ml-1">
                              Save ${savings}/year
                            </span>
                          </p>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-3xl font-extrabold text-gray-900">
                              ${displayPrice}
                            </span>
                            <span className="text-gray-600 text-xs">/month</span>
                          </div>
                          <p className="text-xs text-gray-500">Billed monthly</p>
                        </div>
                      )}
                    </div>

                    {/* Enterprise Credits Slider */}
                    {plan.id === 'enterprise' && (
                      <div className="mb-4 p-3 bg-amber-50 rounded-lg border border-amber-200">
                        <label className="block text-xs font-semibold text-gray-700 mb-2">
                          Custom Credits: <span className="text-amber-600">{enterpriseCredits.toLocaleString()}</span>
                        </label>
                        <input
                          type="range"
                          min={ENTERPRISE_CREDITS_MIN}
                          max={ENTERPRISE_CREDITS_MAX}
                          step="100"
                          value={enterpriseCredits}
                          onChange={(e) => setEnterpriseCredits(parseInt(e.target.value))}
                          className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                        />
                        <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                          <span>{ENTERPRISE_CREDITS_MIN.toLocaleString()}</span>
                          <span>{ENTERPRISE_CREDITS_MAX.toLocaleString()}</span>
                        </div>
                      </div>
                    )}

                    {/* Credits Display */}
                    <div className={`mb-4 p-3 rounded-lg shadow-sm ${colors.creditsBg}`}>
                      <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-1">
                          <Zap className={`w-4 h-4 ${colors.creditsIcon}`} />
                          <span className="text-2xl font-extrabold text-gray-900">
                            {credits ? credits.toLocaleString() : '—'}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-gray-700">
                          AI Credits/month
                        </span>
                      </div>
                    </div>

                    {/* Annual Savings Badge */}
                    {(billingCycle === 'annual' || plan.id === 'enterprise') && savings > 0 && (
                      <div className="mb-4 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-center">
                        <span className="text-xs font-bold text-green-700">
                          💰 Save ${savings.toLocaleString()}/year with annual billing
                        </span>
                      </div>
                    )}

                    {/* Enterprise Annual Only Notice */}
                    {plan.id === 'enterprise' && (
                      <div className="mb-4 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
                        <span className="text-[10px] font-medium text-amber-700">
                          Annual billing only • Custom credits
                        </span>
                      </div>
                    )}

                    {/* Features */}
                    <ul className="space-y-2 mb-5">
                      {(plan.features || []).map((feature, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className={`p-0.5 rounded-full mt-0.5 flex-shrink-0 ${colors.checkBg}`}>
                            <Check className={`w-4 h-4 ${colors.checkIcon}`} />
                          </div>
                          <span className="text-gray-700 text-sm">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Button */}
                    <button
                      onClick={() => handleUpgrade(plan.id)}
                      className={`w-full py-2.5 px-4 rounded-lg font-bold text-sm transition-all duration-200 shadow-sm cursor-pointer ${isCurrentPlan(plan.id)
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed shadow-none'
                        : colors.button
                        }`}
                    >
                      {getButtonText(plan.id)}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Info Section */}
          <div className="mt-8 text-center space-y-4">
            <div className="bg-white rounded-xl shadow-md p-8 max-w-4xl mx-auto">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">Credit System Information</h3>
              <div className="grid md:grid-cols-2 gap-6 text-left">
                <div>
                  <h4 className="font-bold text-gray-900 mb-3">How Credits Work:</h4>
                  <ul className="space-y-2 text-sm text-gray-700">
                    <li>✓ Starter tools use fewer credits</li>
                    <li>✓ Advanced tools use more credits</li>
                    <li>✓ AI Agents consume the most credits</li>
                    <li>✓ Credits refresh monthly</li>
                    <li>✓ Unused credits reset each cycle</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 mb-3">Billing Tips:</h4>
                  <ul className="space-y-2 text-sm text-gray-700">
                    <li>✓ Save 20% with annual billing</li>
                    <li>✓ Enterprise: custom credits (3000–10000)</li>
                    <li>✓ Cancel anytime, active until period end</li>
                    <li>✓ Upgrade instantly, no downtime</li>
                    <li>✓ All tools are premium (Starter & Advanced)</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Pricing;
