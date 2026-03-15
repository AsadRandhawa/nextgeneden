/**
 * User Profile Page
 * Shows user information, current plan, and credit usage
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Zap, Crown, Star, ArrowLeft, LogOut, Edit2, CreditCard, Briefcase } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { getCurrentUser } from '../api/auth';
import { getSubscriptionStatus } from '../api/payments';
import { logoutUser } from '../api/auth';
import { getSurvey } from '../api/onboarding';
import { clearAuthCache } from '../components/ProtectedRoute';
import { getPlanById } from '../config/plansConfig';
import logger from '../utils/logger';

const Profile = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const [userResponse, subscriptionResponse, surveyResponse] = await Promise.all([
        getCurrentUser(),
        getSubscriptionStatus(),
        getSurvey().catch((error) => {
          // 404 is not an error - user just hasn't completed survey yet
          if (error.response?.status === 404) return null;
          throw error;
        })
      ]);

      setUser(userResponse.data || userResponse);
      setSubscription(subscriptionResponse.data || subscriptionResponse);
      setSurvey(surveyResponse || null);
    } catch (error) {
      logger.error('Error fetching profile:', error);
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

  const getPlanIcon = (planId) => {
    if (planId === 'free') return <Star className="w-8 h-8 text-blue-600" />;
    if (planId === 'pro') return <Star className="w-8 h-8 text-purple-600" />;
    return <Crown className="w-8 h-8 text-amber-600" />;
  };

  const getPlanColor = (planId) => {
    if (planId === 'free') return 'from-blue-50 to-blue-100 border-blue-200';
    if (planId === 'pro') return 'from-purple-50 to-pink-50 border-purple-200';
    return 'from-amber-50 to-orange-50 border-amber-200';
  };

  const getButtonColor = (planId) => {
    if (planId === 'free') return 'from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800';
    if (planId === 'pro') return 'from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700';
    return 'from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }

  const plan = subscription?.plan || 'free';
  const planDetails = getPlanById(plan);
  const creditsUsed = subscription?.usage_count || 0;
  const creditsTotal = subscription?.usage_limit || planDetails?.monthlyCredits || 0;
  const creditsRemaining = Math.max(0, creditsTotal - creditsUsed);
  const creditsPercentage = creditsTotal > 0 ? (creditsUsed / creditsTotal) * 100 : 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card/90 dark:bg-card/95 backdrop-blur border-b border-border sticky top-0 z-30 shadow-sm">
        <div className="px-4 sm:px-6 py-3 sm:py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <button
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-2 rounded-lg p-2 text-muted-foreground hover:bg-secondary transition-colors"
              title="Back to dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-medium">Back</span>
            </button>
            <h1 className="flex-1 text-center text-lg sm:text-xl font-bold text-foreground">My Profile</h1>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Business Profile Card */}
          {survey ? (
            <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                  <Briefcase className="w-8 h-8 text-amber-600" />
                  Business Profile
                </h2>
                <button
                  onClick={() => navigate('/onboarding-survey')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100 transition-colors font-medium text-sm"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-6">
                {/* Location */}
                {survey.based_in && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Based In</label>
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                      <p className="text-gray-900 font-medium">{survey.based_in}</p>
                    </div>
                  </div>
                )}

                {/* Work Type */}
                {survey.work_type && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Work Type</label>
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                      <p className="text-gray-900 font-medium">{survey.work_type}</p>
                    </div>
                  </div>
                )}

                {/* AI Comfort */}
                {survey.ai_comfort && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">AI Comfort Level</label>
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                      <p className="text-gray-900 font-medium capitalize">{survey.ai_comfort}</p>
                    </div>
                  </div>
                )}

                {/* Response Preference */}
                {survey.ai_response_preference && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">AI Response Style</label>
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                      <p className="text-gray-900 font-medium capitalize">{survey.ai_response_preference}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Description */}
              {survey.description && (
                <div className="mt-6 space-y-2">
                  <label className="block text-sm font-medium text-gray-700">Business Description</label>
                  <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                    <p className="text-gray-900">{survey.description}</p>
                  </div>
                </div>
              )}

              {/* Main Goals */}
              {survey.main_goal && survey.main_goal.length > 0 && (
                <div className="mt-6 space-y-2">
                  <label className="block text-sm font-medium text-gray-700">Main Goals</label>
                  <div className="flex flex-wrap gap-2">
                    {survey.main_goal.map((goal, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-medium"
                      >
                        {goal}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 border border-dashed border-amber-300 bg-amber-50">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3 mb-2">
                    <Briefcase className="w-8 h-8 text-amber-600" />
                    Complete Your Business Profile
                  </h2>
                  <p className="text-gray-600">Tell us about your business so we can personalize AI responses for you.</p>
                </div>
                <button
                  onClick={() => navigate('/onboarding-survey')}
                  className="px-6 py-3 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors font-semibold"
                >
                  Complete Profile
                </button>
              </div>
            </div>
          )}

          {/* User Info Card */}
          <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-3">
              <User className="w-8 h-8 text-blue-600" />
              Personal Information
            </h2>

            <div className="grid sm:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Full Name</label>
                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <User className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-900 font-medium">{user?.username || 'N/A'}</span>
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Email Address</label>
                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <Mail className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-900 font-medium">{user?.email || 'N/A'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Subscription Card */}
          <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-3">
              <CreditCard className="w-8 h-8 text-purple-600" />
              Subscription & Credits
            </h2>

            <div className="space-y-6">
              {/* Plan Card */}
              <div className={`bg-gradient-to-br ${getPlanColor(plan)} border rounded-xl p-6`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    {getPlanIcon(plan)}
                    <div>
                      <p className="text-sm text-gray-600 font-medium">Current Plan</p>
                      <h3 className="text-3xl font-bold text-gray-900">{planDetails?.name || 'N/A'}</h3>
                      <p className="text-gray-600 mt-1">{planDetails?.price_display || 'Custom pricing'}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => navigate('/pricing')}
                    className={`px-4 py-2 rounded-lg font-medium text-white bg-gradient-to-r ${getButtonColor(plan)} transition-all shadow-sm hover:shadow-md`}
                  >
                    View Plans
                  </button>
                </div>
              </div>

              {/* Credits Usage */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-yellow-500" />
                    <span className="font-semibold text-gray-900">Credits Usage</span>
                  </div>
                  <span className="text-sm font-bold text-gray-600">
                    {creditsUsed.toLocaleString()} / {creditsTotal.toLocaleString()}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden shadow-sm">
                  <div
                    className={`h-full bg-gradient-to-r ${creditsPercentage > 80
                        ? 'from-red-500 to-red-600'
                        : creditsPercentage > 50
                          ? 'from-yellow-500 to-orange-500'
                          : 'from-green-500 to-emerald-600'
                      } transition-all duration-500`}
                    style={{ width: `${Math.min(creditsPercentage, 100)}%` }}
                  ></div>
                </div>

                {/* Credits Stats */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <p className="text-xs text-blue-600 font-medium mb-1">USED</p>
                    <p className="text-2xl font-bold text-blue-900">{creditsUsed.toLocaleString()}</p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                    <p className="text-xs text-green-600 font-medium mb-1">REMAINING</p>
                    <p className="text-2xl font-bold text-green-900">{creditsRemaining.toLocaleString()}</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                    <p className="text-xs text-purple-600 font-medium mb-1">TOTAL</p>
                    <p className="text-2xl font-bold text-purple-900">{creditsTotal.toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {/* Plan Features */}
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <h4 className="font-semibold text-gray-900 mb-3">Plan Features</h4>
                <ul className="space-y-2">
                  {(planDetails?.features || []).map((feature, index) => (
                    <li key={index} className="flex items-center gap-2 text-sm text-gray-700">
                      <span className="w-2 h-2 bg-blue-600 rounded-full"></span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Status Info */}
              {subscription?.is_active && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-sm text-green-800 font-medium">
                    ✓ Subscription is active and running
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => navigate('/pricing')}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-semibold hover:from-purple-700 hover:to-pink-700 transition-all shadow-md hover:shadow-lg"
            >
              Upgrade Plan
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-all shadow-md"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
