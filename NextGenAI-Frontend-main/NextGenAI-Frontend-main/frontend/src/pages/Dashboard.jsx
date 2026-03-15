import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import ThemeToggle from '../components/ThemeToggle';
import Home from './Home';
import ToolsMarketplace from '../components/ToolsMarketplace';
import NoSubscriptionModal from '../components/NoSubscriptionModal';
import { TOOLS_CONFIG } from '../config/toolsConfig';
import { getPlanById } from '../config/plansConfig';
import { Menu, LogOut, CreditCard, Zap, LayoutGrid, ChevronLeft, Crown, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import CreditDisplay from '../components/CreditDisplay';

const Dashboard = () => {
  const [selectedTool, setSelectedTool] = useState(null); // null = marketplace view
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Centralized auth state — no local fetching needed
  const {
    user,
    subscription,
    userPlan,
    userCredits,
    isLoadingUser: loadingCredits,
    updateCredits,
    logout,
    refetchSubscription,
  } = useAuth();

  // Safer trigger logic: Shows modal if user exists, has no active subscription, and is NOT an admin
  // Safer trigger logic: Shows modal if user exists, is NOT an admin, 
  // and either has no subscription OR has 0 credits.
  const showNoSubscriptionModal = !!(
    user && 
    !loadingCredits && 
    !user?.isAdmin && 
    (!subscription || userCredits === 0)
  );

  const currentTool = selectedTool ? TOOLS_CONFIG[selectedTool] : null;
  const Icon = currentTool ? currentTool.icon : LayoutGrid;
  const planInfo = getPlanById(userPlan);

  const toolsList = useMemo(() => Object.values(TOOLS_CONFIG), []);
  const totalTools = toolsList.length;
  const advancedToolsCount = useMemo(() => toolsList.filter(tool => tool.isPremium).length, [toolsList]);
  const agentToolsCount = useMemo(() => toolsList.filter(tool => tool.isAgent).length, [toolsList]);
  const starterToolsCount = totalTools - advancedToolsCount - agentToolsCount;

  const handleUpgradeClick = useCallback(() => {
    navigate('/pricing');
  }, [navigate]);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  // After payment success redirect: call subscription API once so dashboard shows fresh plan/credits
  useEffect(() => {
    if (location.state?.fromPaymentSuccess && refetchSubscription) {
      refetchSubscription();
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state?.fromPaymentSuccess, location.pathname, navigate, refetchSubscription]);

  // Auto-close sidebar on mobile when screen size changes to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileSidebarOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="flex min-h-screen bg-background">

      {/* Sidebar - only show when tool is selected */}
      {selectedTool && (
        <Sidebar
          selectedTool={selectedTool}
          onSelectTool={setSelectedTool}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          userPlanName={planInfo.name}
          userCredits={userCredits}
          userPlan={userPlan}
        />
      )}

      {/* Main Content - full width on mobile, flex-1 on desktop */}
      <main className="w-full lg:flex-1 flex flex-col min-h-screen">

        {/* Top Bar - only show when tool is selected */}
        {selectedTool && (
          <header className="bg-card/90 dark:bg-card/95 backdrop-blur border-b border-border sticky top-0 z-30 shadow-sm">
            <div className="px-4 sm:px-6 py-3 sm:py-4">
              <div className="max-w-7xl mx-auto flex items-center gap-4">

                {/* Back to Marketplace Button */}
                <button
                  onClick={() => setSelectedTool(null)}
                  className="inline-flex items-center gap-2 rounded-lg p-2 text-muted-foreground hover:bg-secondary transition-colors"
                  title="Back to marketplace"
                >
                  <ChevronLeft className="w-5 h-5" />
                  <span className="hidden sm:inline text-sm font-medium">Back</span>
                </button>

                {/* Mobile Menu Button */}
                <button
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-secondary"
                >
                  <Menu className="w-6 h-6" />
                </button>

                {/* Tool Header */}
                <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                  <div className="inline-flex items-center justify-center rounded-lg sm:rounded-xl bg-accent/10 dark:bg-accent/20 p-1.5 sm:p-2 flex-shrink-0">
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-accent" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-lg lg:text-xl font-semibold text-foreground truncate">
                      {currentTool.title}
                    </h2>
                    <p className="text-[10px] sm:text-xs lg:text-sm text-muted-foreground truncate">
                      {currentTool.description}
                    </p>
                  </div>
                </div>

                {/* Plan Button - Shows Current Plan */}
                <button
                  onClick={() => navigate('/pricing')}
                  className={`hidden sm:inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-colors border ${userPlan === 'premium'
                    ? 'text-purple-700 bg-purple-50 border-purple-200 hover:bg-purple-100'
                    : 'text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100'
                    } focus:outline-none focus:ring-2 focus:ring-offset-2`}
                  title={`Current Plan: ${planInfo.name}`}
                >
                  <CreditCard className="w-4 h-4" />
                  {planInfo.name}
                </button>

                {/* Credits Badge / Upgrade Button */}
                <button
                  onClick={() => navigate('/pricing')}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors"
                  title={!subscription ? 'Select a Plan' : 'View Credits'}
                >
                  <Zap className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {!subscription
                      ? 'Choose Plan'
                      : `${userCredits === 'unlimited' || userCredits === '∞' ? '∞' : (userCredits ?? '...')} Credits`}
                  </span>
                </button>

                <ThemeToggle className="flex-shrink-0" />

                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>

              </div>
            </div>
          </header>
        )}

        {/* Marketplace View or Tool UI */}
        <div className="flex-1 overflow-y-auto">
          {selectedTool ? (
            // Tool View
            <div className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 lg:py-6">
              <div className="max-w-5xl mx-auto space-y-4">

                {/* Credit Display Card - Always visible, even while loading */}
                <CreditDisplay
                  credits={loadingCredits ? null : (userCredits || 0)}
                  plan={userPlan}
                  onUpgradeClick={handleUpgradeClick}
                  subscription={subscription}
                />

                {/* Main Tool Card */}
                <div className="bg-card rounded-xl sm:rounded-2xl shadow-sm border border-border p-3 sm:p-4 lg:p-6">
                  <Home
                    selectedTool={selectedTool}
                    userCredits={userCredits}
                    onCreditsUpdate={updateCredits}
                    userPlan={userPlan}
                  />
                </div>
              </div>
            </div>
          ) : (
            // Marketplace View
            <div className="relative">
              {/* Top Bar for Marketplace */}
              <div className="bg-card/90 dark:bg-card/95 backdrop-blur border-b border-border sticky top-0 z-30 shadow-sm">
                <div className="px-4 sm:px-6 py-4">
                  <div className="max-w-7xl mx-auto flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-accent/10 dark:bg-accent/20 rounded-xl">
                        <LayoutGrid className="w-6 h-6 text-accent" />
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Dashboard</p>
                        <h1 className="text-xl sm:text-2xl font-bold text-foreground">AI Tools Marketplace</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">Discover tools to grow your business</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ThemeToggle size="sm" />
                      {/* Plan Card */}
                      <button
                        onClick={() => navigate('/pricing')}
                        className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs sm:text-sm font-semibold text-foreground hover:bg-secondary"
                        title={`Current Plan: ${planInfo.name}`}
                      >
                        <CreditCard className="w-4 h-4 text-indigo-600" />
                        {planInfo.name}
                      </button>

                      {/* Credits Display */}
                      <div className="px-3 py-2 bg-accent/10 dark:bg-accent/20 rounded-xl border border-accent/20">
                        <div className="flex items-center gap-2">
                          <Zap className="w-4 h-4 text-accent" />
                          <span className="text-sm font-bold text-foreground">
                            {loadingCredits ? '...' : (userCredits === 'unlimited' || userCredits === '∞' ? '∞' : userCredits)}
                          </span>
                          <span className="text-xs text-muted-foreground">credits</span>
                        </div>
                      </div>

                      {/* Upgrade Button */}
                      {!subscription && (
                        <button
                          onClick={() => navigate('/pricing')}
                          className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold text-xs sm:text-sm hover:from-indigo-700 hover:to-purple-700 transition-all shadow-md hover:shadow-lg"
                        >
                          Choose Plan
                        </button>
                      )}

                      {/* Logout */}
                      <button
                        onClick={handleLogout}
                        className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span className="hidden sm:inline">Logout</span>
                      </button>

                      {/* Profile Button */}
                      <button
                        onClick={() => navigate('/profile')}
                        className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
                        title="View your profile"
                      >
                        <User className="w-4 h-4" />
                        <span className="hidden sm:inline">User Profile</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Overview Cards */}
              <div className="px-4 sm:px-6 py-6">
                <div className="max-w-7xl mx-auto space-y-6">
                  <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground dark:text-white">Total Tools</p>
                          <p className="text-2xl font-bold text-foreground">{totalTools}</p>
                          <p className="text-xs text-muted-foreground dark:text-white">{starterToolsCount} starter tools</p>
                        </div>
                        <div className="inline-flex items-center justify-center rounded-xl bg-accent/10 dark:bg-accent/20 p-2">
                          <LayoutGrid className="w-5 h-5 text-accent" />
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground dark:text-white">Advanced Tools</p>
                          <p className="text-2xl font-bold text-foreground">{advancedToolsCount}</p>
                          <p className="text-xs text-muted-foreground dark:text-white">Unlock with Premium Plan</p>
                        </div>
                        <div className="inline-flex items-center justify-center rounded-xl bg-premium/10 dark:bg-premium/20 p-2">
                          <Crown className="w-5 h-5 text-premium" />
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground dark:text-white">AI Agents</p>
                          <p className="text-2xl font-bold text-foreground">{agentToolsCount}</p>
                          <p className="text-xs text-muted-foreground dark:text-white">Advanced AI workflows</p>
                        </div>
                        <div className="inline-flex items-center justify-center rounded-xl bg-agent/10 dark:bg-agent/20 p-2">
                          <Sparkles className="w-5 h-5 text-agent" />
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground dark:text-white">Credits</p>
                          <p className="text-2xl font-bold text-foreground">
                            {loadingCredits ? '...' : (userCredits === 'unlimited' || userCredits === '∞' ? '∞' : userCredits)}
                          </p>
                          <p className="text-xs text-muted-foreground dark:text-white">Plan: {planInfo.name}</p>
                        </div>
                        <div className="inline-flex items-center justify-center rounded-xl bg-accent/10 dark:bg-accent/20 p-2">
                          <Zap className="w-5 h-5 text-accent" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Marketplace Content */}
                  <ToolsMarketplace onSelectTool={setSelectedTool} userPlan={userPlan} />
                </div>
              </div>
            </div>
          )}
        </div>

      </main>

      {/* No Subscription Modal */}
      <NoSubscriptionModal
        isOpen={showNoSubscriptionModal}
        onUpgrade={handleUpgradeClick}
      />
    </div>
  );
};

export default Dashboard;