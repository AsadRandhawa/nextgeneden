import { useState, useEffect, useRef, memo, useMemo, useCallback } from 'react';
import { X, MessageSquare, ChevronLeft, Menu, Crown, Zap, Sparkles, Bot, Users, LayoutGrid } from 'lucide-react';
import { TOOLS_CONFIG } from '../config/toolsConfig';

const Sidebar = memo(({ selectedTool, onSelectTool, isMobileOpen, onCloseMobile, userPlanName = 'Starter', userCredits = 0, userPlan = 'starter' }) => {
    const [collapsed, setCollapsed] = useState(false);
    const [activeTab, setActiveTab] = useState('starter'); // 'starter', 'advanced', 'agents'
    const [showUpgradePopup, setShowUpgradePopup] = useState(false);
    const prevSelectedToolRef = useRef(selectedTool);
    const isInitialMount = useRef(true);

    // Auto-close sidebar on mobile when tool is selected (only when tool actually changes)
    useEffect(() => {
        // Skip on initial mount
        if (isInitialMount.current) {
            isInitialMount.current = false;
            prevSelectedToolRef.current = selectedTool;
            return;
        }

        // Only close if tool actually changed and we're on mobile with sidebar open
        if (window.innerWidth < 1024 && isMobileOpen && prevSelectedToolRef.current !== selectedTool) {
            // Tool was selected, close sidebar after a brief delay
            const timer = setTimeout(() => {
                onCloseMobile();
            }, 200);
            prevSelectedToolRef.current = selectedTool;
            return () => clearTimeout(timer);
        }

        prevSelectedToolRef.current = selectedTool;
    }, [selectedTool, isMobileOpen, onCloseMobile]);

    // Get categorized tools
    const starterTools = Object.values(TOOLS_CONFIG).filter(tool => !tool.isPremium && !tool.isAgent);
    const advancedTools = Object.values(TOOLS_CONFIG).filter(tool => tool.isPremium && !tool.isAgent);

    // AI Agents
    const aiAgents = [
        { id: 'cvAgent', title: 'AI CV Strategy Agent', icon: Users, description: 'AI-powered candidate screening and recommendations' },
        { id: 'virtual_assistant', title: 'Virtual Assistant', icon: Sparkles, description: 'General assistance and task management' },
        { id: 'seo_specialist', title: 'SEO Specialist', icon: Sparkles, description: 'SEO optimization and keyword research' },
        { id: 'sales_strategist', title: 'Sales Strategist', icon: Sparkles, description: 'Sales strategies and frameworks' },
        { id: 'personal_growth_coach', title: 'Personal Growth Coach', icon: Sparkles, description: 'Personal development and planning' },
        { id: 'email_marketer', title: 'Email Marketer', icon: Sparkles, description: 'Email campaigns and marketing copy' },
        { id: 'ecommerce_specialist', title: 'Ecommerce Specialist', icon: Sparkles, description: 'E-commerce optimization and product listings' },
        { id: 'copywriter', title: 'Copywriter', icon: Sparkles, description: 'Professional copywriting for various needs' },
        { id: 'social_media_manager', title: 'Social Media Manager', icon: Sparkles, description: 'Social media content and strategy' },
        { id: 'customer_support_assistant', title: 'Customer Support Assistant', icon: Sparkles, description: 'Customer service responses and support' },
        { id: 'data_analyst', title: 'Data Analyst', icon: Sparkles, description: 'Data analysis and insights' },
        { id: 'recruiter', title: 'Recruiter', icon: Sparkles, description: 'Recruitment and talent acquisition' },
        { id: 'business_strategist', title: 'Business Strategist', icon: Sparkles, description: 'Business planning and strategy' },
    ];

    // Handle tool selection with access check
    const handleToolClick = (toolId, isPremium = false) => {
        // Allow all users to access tools, credit check happens on usage
        onSelectTool(toolId);
        onCloseMobile();
    };

    // Render tools based on active tab
    const renderToolsList = () => {
        let tools = [];

        if (activeTab === 'starter') {
            tools = starterTools;
        } else if (activeTab === 'advanced') {
            tools = advancedTools;
        } else if (activeTab === 'agents') {
            return aiAgents.map((agent) => {
                const Icon = agent.icon;
                const isComingSoon = agent.description === 'Coming soon';
                const isActive = selectedTool === agent.id;

                return (
                    <button
                        key={agent.id}
                        onClick={() => !isComingSoon && handleToolClick(agent.id, false)}
                        className={`w-full text-left p-2.5 sm:p-3 rounded-lg sm:rounded-xl border transition-all ${isActive
                            ? 'border-sidebar-ring bg-sidebar-ring/15 shadow-sm'
                            : isComingSoon
                                ? 'border-dashed border-sidebar-border bg-sidebar-accent/50 opacity-60 cursor-not-allowed'
                                : 'border-sidebar-border bg-sidebar-accent/30 hover:border-sidebar-ring/50'
                            }`}
                        disabled={isComingSoon}
                    >
                        <div className="flex items-start gap-2 sm:gap-3">
                            <div className={`inline-flex items-center justify-center rounded-lg p-1.5 sm:p-2 flex-shrink-0 ${isActive ? 'bg-sidebar-ring text-white' : 'bg-sidebar-ring/20 text-sidebar-ring'
                                }`}>
                                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </div>
                            {!collapsed && (
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-medium mb-0.5 text-xs sm:text-sm text-sidebar-foreground">
                                        {agent.title}
                                    </h3>
                                    <p className="text-[10px] sm:text-xs text-sidebar-foreground/70 line-clamp-2">
                                        {agent.description}
                                    </p>
                                </div>
                            )}
                        </div>
                    </button>
                );
            });
        }

        return tools.map((tool) => {
            const Icon = tool.icon;
            const isActive = selectedTool === tool.id;
            const isPremiumTool = tool.isPremium === true;
            // Allow access to all tools, credits will be checked on usage
            const hasAccess = true;

            return (
                <button
                    key={tool.id}
                    onClick={() => handleToolClick(tool.id, isPremiumTool)}
                    className={`w-full text-left p-2.5 sm:p-3 rounded-lg sm:rounded-xl border text-xs sm:text-sm transition-all touch-manipulation relative
            ${isActive
                            ? 'border-sidebar-ring bg-sidebar-ring/15 shadow-sm'
                            : hasAccess
                                ? 'border-sidebar-border bg-sidebar-accent/30 hover:border-sidebar-ring/50 hover:bg-sidebar-accent/50 active:bg-sidebar-accent'
                                : 'border-sidebar-border bg-sidebar-accent/50 opacity-60 cursor-not-allowed'
                        }`}
                    disabled={!hasAccess}
                >
                    <div className="flex items-start gap-2 sm:gap-3">
                        <div
                            className={`inline-flex items-center justify-center rounded-lg p-1.5 sm:p-2 flex-shrink-0
              ${isActive ? 'bg-sidebar-ring text-white' : isPremiumTool ? 'bg-premium/20 text-premium' : 'bg-sidebar-accent text-sidebar-foreground'}
            `}
                        >
                            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </div>

                        {!collapsed && (
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <h3 className="font-medium mb-0.5 text-xs sm:text-sm text-sidebar-foreground">
                                        {tool.title}
                                    </h3>
                                    {isPremiumTool && (
                                        <Crown className="w-3 h-3 text-premium flex-shrink-0" />
                                    )}
                                </div>
                                <p className="text-[10px] sm:text-xs text-sidebar-foreground/70 line-clamp-2">
                                    {tool.description}
                                </p>
                                {isPremiumTool && userPlan !== 'premium' && (
                                    <p className="text-[10px] text-premium font-medium mt-1">
                                        Premium Only
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </button>
            );
        });
    };

    return (
        <>
            {/* Mobile Overlay */}
            {isMobileOpen && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
                    onClick={onCloseMobile}
                />
            )}

            {/* Sidebar - fixed on mobile (no space), sticky on desktop */}
            <aside
                className={`
          fixed lg:sticky top-0 left-0 h-screen bg-sidebar border-r border-sidebar-border
          flex flex-col z-50 transition-all duration-300 ease-in-out
          w-72 ${collapsed ? 'lg:w-20' : 'lg:w-72'}
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
            >
                {/* Header */}
              <div className="p-3 sm:p-4 border-b border-sidebar-border bg-sidebar-accent/50">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <div className="inline-flex items-center justify-center bg-sidebar-primary text-sidebar-primary-foreground p-1.5 sm:p-2 rounded-lg sm:rounded-xl shadow-md flex-shrink-0">
                                <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div
                                className={`transition-all duration-200 origin-left min-w-0 ${collapsed ? 'lg:opacity-0 lg:scale-95 lg:w-0 lg:hidden' : 'opacity-100'
                                    }`}
                            >
                                <h1 className="text-sm sm:text-base font-bold text-sidebar-foreground truncate">NXTGENAI</h1>
                                <p className="text-[10px] sm:text-xs text-sidebar-foreground/70 font-medium truncate">AI Tools</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={onCloseMobile}
                                className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-sidebar-foreground hover:bg-sidebar-accent hover:opacity-100 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Tools Navigation with Tabs */}
                <nav className="flex-1 overflow-y-auto p-2 sm:p-3 flex flex-col">
                    {/* Browse All Tools Button */}
                    <button
                        onClick={() => onSelectTool(null)}
                        className="w-full mb-4 p-3 sm:p-3.5 rounded-xl bg-sidebar-primary text-sidebar-primary-foreground font-bold text-sm hover:opacity-90 transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 border border-sidebar-border"
                    >
                        <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5" />
                        {!collapsed && <span>Browse All</span>}
                    </button>

                    {/* Tab Navigation */}
                    {!collapsed && (
                        <div className="flex gap-2 mb-4 rounded-lg bg-sidebar-accent/30 p-1.5 border border-sidebar-border">
                            <button
                                onClick={() => setActiveTab('starter')}
                                className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded text-[10px] sm:text-xs font-semibold transition-all ${activeTab === 'starter'
                                    ? 'bg-sidebar text-sidebar-ring shadow-sm text-sidebar-foreground'
                                    : 'text-sidebar-foreground/70 hover:text-sidebar-foreground'
                                    }`}
                                title="Starter Tools"
                            >
                                <Zap className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Starter</span>
                            </button>
                            <button
                                onClick={() => setActiveTab('advanced')}
                                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-md text-[10px] sm:text-xs font-bold transition-all duration-200 ${activeTab === 'advanced'
                                        ? 'bg-premium/20 dark:bg-premium/10 text-premium border border-premium/40 shadow-sm'
                                        : 'text-sidebar-foreground/70 hover:text-premium hover:bg-premium/10'
                                    }`}
                                title="Premium Tools"
                            >
                                <Crown className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Premium</span>
                            </button>
                            <button
                                onClick={() => setActiveTab('agents')}
                                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-md text-[10px] sm:text-xs font-bold transition-all duration-200 ${activeTab === 'agents'
                                        ? 'bg-sidebar-ring/20 dark:bg-sidebar-ring/10 text-sidebar-ring border border-sidebar-ring/40 shadow-sm'
                                        : 'text-sidebar-foreground/70 hover:text-sidebar-ring hover:bg-sidebar-ring/10'
                                    }`}
                                title="AI Agents"
                            >
                                <Bot className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Agents</span>
                            </button>
                        </div>
                    )}

                    {/* Tools List */}
                    <div className="space-y-1.5 sm:space-y-2">
                        {renderToolsList()}
                    </div>
                </nav>

                {/* Footer (only when expanded on desktop or always on mobile) */}
                {!collapsed && (
                    <div className="p-3 sm:p-4 border-t border-sidebar-border bg-sidebar-accent/30">
                        <div className="flex items-center gap-2 sm:gap-3 rounded-xl sm:rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground px-3 sm:px-4 py-3 sm:py-4 shadow-lg border border-sidebar-border">
                            <div className="inline-flex items-center justify-center rounded-lg bg-sidebar-ring/80 p-2 flex-shrink-0">
                                <Zap className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-xs sm:text-sm font-bold">{userPlanName} Plan</h2>
                                <p className="text-[11px] sm:text-xs text-sidebar-primary-foreground/80 line-clamp-1 font-semibold">
                                    {userCredits === 'unlimited' || userCredits === '∞' ? '∞' : userCredits} Credits
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Desktop collapse toggle - floating on the edge near the top */}
                <button
                    type="button"
                    onClick={() => setCollapsed((prev) => !prev)}
                    className="hidden lg:flex items-center justify-center absolute -right-3 top-16 h-8 w-8 rounded-full border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm hover:bg-sidebar-accent transition-colors"
                    aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                    {collapsed ? (
                        <Menu className="w-4 h-4" />
                    ) : (
                        <ChevronLeft className="w-4 h-4" />
                    )}
                </button>
            </aside>

            {/* Floating promo pill when collapsed on desktop - above sidebar */}
            {collapsed && (
                <div className="hidden lg:flex fixed bottom-6 left-6 z-[60]">
                    <div className="flex items-center gap-3 rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground px-4 py-3 shadow-xl border border-sidebar-border backdrop-blur-sm">
                        <div className="inline-flex items-center justify-center rounded-lg bg-sidebar-ring/80 p-2 flex-shrink-0">
                            <Zap className="w-4 h-4" />
                        </div>
                        <div>
                            <h4 className="text-xs font-bold">{userPlanName}</h4>
                            <p className="text-[10px] text-sidebar-primary-foreground/80 font-semibold">
                                {userCredits === 'unlimited' || userCredits === '∞' ? '∞' : userCredits} Credits
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Upgrade Popup Modal */}
            {showUpgradePopup && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
                    <div className="bg-card rounded-2xl shadow-2xl max-w-md w-full border border-border overflow-hidden animate-in zoom-in-95 duration-300">
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-border bg-secondary/50">
                            <h2 className="text-lg font-bold text-foreground">Unlock Premium</h2>
                            <button
                                onClick={() => setShowUpgradePopup(false)}
                                className="inline-flex items-center justify-center rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-6 space-y-6">
                            <div className="flex items-center justify-center">
                                <div className="inline-flex items-center justify-center rounded-full bg-premium/20 p-5">
                                    <Crown className="w-9 h-9 text-premium" />
                                </div>
                            </div>

                            <div className="text-center space-y-3">
                                <h3 className="text-2xl font-bold text-foreground">Premium Access</h3>
                                <p className="text-sm text-muted-foreground leading-relaxed">
                                    Get instant access to premium tools with advanced features and priority support.
                                </p>
                            </div>

                            <div className="bg-secondary/50 rounded-xl p-5 space-y-4 border border-border">
                                <h4 className="text-sm font-bold text-foreground">What You Get:</h4>
                                <ul className="space-y-3 text-sm text-muted-foreground">
                                    <li className="flex items-center gap-3">
                                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-premium flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </div>
                                        <span className="font-medium text-foreground">All premium tools & features</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-premium flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </div>
                                        <span className="font-medium text-foreground">1,000+ monthly credits</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-premium flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </div>
                                        <span className="font-medium text-foreground">Priority support access</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-premium flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </div>
                                        <span className="font-medium text-foreground">Advanced customization</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="p-6 border-t border-border space-y-3 bg-secondary/30">
                            <button
                                onClick={() => {
                                    window.location.href = '/pricing';
                                }}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg hover:from-purple-700 hover:to-indigo-700 transition-all duration-200 active:scale-95"
                            >
                                <Crown className="w-4 h-4" />
                                Upgrade Now
                            </button>
                            <button
                                onClick={() => setShowUpgradePopup(false)}
                                className="w-full rounded-lg px-4 py-3 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors duration-200"
                            >
                                Continue Browsing
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
});

Sidebar.displayName = 'Sidebar';

export default Sidebar;
