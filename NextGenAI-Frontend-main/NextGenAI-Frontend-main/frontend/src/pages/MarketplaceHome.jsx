import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Sparkles, TrendingUp, Star, ArrowRight } from 'lucide-react';
import { TOOLS_CONFIG } from '../config/toolsConfig';

const MarketplaceHome = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const allTools = useMemo(() => Object.values(TOOLS_CONFIG), []);
  const categories = useMemo(() => ['all', ...new Set(allTools.map(tool => tool.category))], [allTools]);
  
  const featuredTools = useMemo(() => allTools.filter(tool => tool.featured).slice(0, 6), [allTools]);
  const trendingTools = useMemo(() => allTools.filter(tool => tool.popularity === 'trending').slice(0, 6), [allTools]);

  const handleNavigateToTools = useCallback((category = null) => {
    navigate(`/marketplace/tools${category ? `?category=${category}` : ''}`);
  }, [navigate]);

  const getCategoryIcon = (category) => {
    const categoryIcons = {
      'Content Creation': '✍️',
      'Business Tools': '💼',
      'AI Agents': '🤖',
      'Personal Growth': '📈'
    };
    return categoryIcons[category] || '⚡';
  };

  const ToolCard = ({ tool, compact = false }) => {
    const Icon = tool.icon;
    const accessColor = {
      'Free': 'bg-blue-100 text-blue-700',
      'Premium': 'bg-amber-100 text-amber-700',
      'Paid': 'bg-purple-100 text-purple-700',
      'Enterprise': 'bg-red-100 text-red-700'
    }[tool.accessLevel] || 'bg-slate-100 text-slate-700';

    return (
      <div
        onClick={() => navigate(`/marketplace/tools/${tool.id}`)}
        className={`group bg-white rounded-xl border-2 border-slate-200 hover:border-indigo-400 hover:shadow-lg transition-all duration-200 cursor-pointer overflow-hidden ${
          compact ? 'text-sm' : ''
        }`}
      >
        <div className={compact ? 'p-4' : 'p-5'}>
          <div className={compact ? 'flex items-start justify-between mb-2' : 'flex items-start justify-between mb-3'}>
            <div className={`bg-gradient-to-br from-indigo-100 to-purple-100 rounded-xl group-hover:scale-110 transition-transform ${
              compact ? 'p-2' : 'p-2.5'
            }`}>
              <Icon className={compact ? 'w-5 h-5 text-indigo-600' : 'w-6 h-6 text-indigo-600'} />
            </div>
            <span className={`${accessColor} rounded-lg text-xs font-semibold px-2 py-1`}>
              {tool.accessLevel}
            </span>
          </div>
          
          <h3 className={compact ? 'text-sm font-bold text-slate-900 mb-1' : 'text-lg font-bold text-slate-900 mb-2'}>
            {tool.title}
          </h3>
          
          <p className={compact ? 'text-xs text-slate-600 mb-2 line-clamp-2' : 'text-sm text-slate-600 mb-3 line-clamp-2'}>
            {tool.description}
          </p>

          <div className="flex items-center justify-between">
            <span className={`text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded ${
              compact ? 'text-[11px]' : ''
            }`}>
              {tool.category}
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
          </div>

          {tool.featured && (
            <div className="mt-2 inline-flex items-center gap-1 px-2 py-1 bg-amber-50 rounded-lg">
              <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
              <span className="text-xs font-semibold text-amber-700">Featured</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      {/* Hero Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-8">
        <div className="text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500/20 border border-indigo-500/40 rounded-full text-indigo-300">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-semibold">Marketplace v2.0</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold text-white">
            Discover AI Tools for Every Need
          </h1>

          <p className="text-lg text-slate-300 max-w-2xl mx-auto">
            Explore hundreds of AI-powered tools designed to streamline your workflow, boost productivity, and accelerate your business growth.
          </p>

          {/* Search Bar */}
          <div className="max-w-2xl mx-auto">
            <div className="relative">
              <input
                type="text"
                placeholder="Search tools by name, use case, or industry..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-6 py-3 bg-white rounded-xl border-2 border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all text-slate-900 placeholder-slate-500"
              />
              <button className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-600 hover:text-indigo-700">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Featured Tools Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        {/* Featured Tools */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <Star className="w-6 h-6 text-amber-500 fill-amber-500" />
                Featured Tools
              </h2>
              <p className="text-slate-400 text-sm mt-1">Handpicked tools for maximum impact</p>
            </div>
            <button
              onClick={() => handleNavigateToTools()}
              className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 text-sm"
            >
              View All <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredTools.map(tool => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </section>

        {/* Trending Tools */}
        {trendingTools.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-6 h-6 text-red-500" />
                  Trending Now
                </h2>
                <p className="text-slate-400 text-sm mt-1">Most popular this week</p>
              </div>
              <button
                onClick={() => handleNavigateToTools()}
                className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 text-sm"
              >
                View All <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {trendingTools.map(tool => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </section>
        )}

        {/* Categories */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-white">Browse by Category</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.filter(cat => cat !== 'all').map(category => {
              const toolsInCategory = allTools.filter(t => t.category === category);
              return (
                <button
                  key={category}
                  onClick={() => handleNavigateToTools(category)}
                  className="group bg-white/10 hover:bg-white/20 border border-white/20 hover:border-indigo-500/50 rounded-xl p-5 transition-all duration-200 text-left"
                >
                  <div className="text-4xl mb-3">{getCategoryIcon(category)}</div>
                  <h3 className="font-bold text-white mb-1">{category}</h3>
                  <p className="text-slate-300 text-sm">{toolsInCategory.length} tools</p>
                  <div className="mt-3 opacity-0 group-hover:opacity-100 transition-opacity flex items-center text-indigo-400 text-sm font-semibold">
                    Explore <ArrowRight className="w-3 h-3 ml-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Access Levels CTA */}
        <section className="mt-16 pt-12 border-t border-white/10">
          <h2 className="text-2xl font-bold text-white mb-6">Choose Your Access Level</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-6 hover:border-blue-500/50 transition-colors">
              <div className="text-3xl mb-3">🆓</div>
              <h3 className="font-bold text-white mb-1">Free</h3>
              <p className="text-slate-300 text-sm">Get started with essential tools</p>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-6 hover:border-amber-500/50 transition-colors">
              <Crown className="w-8 h-8 text-amber-500 mb-3" />
              <h3 className="font-bold text-white mb-1">Premium</h3>
              <p className="text-slate-300 text-sm">Advanced features & priority support</p>
            </div>
            <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-6 hover:border-purple-500/50 transition-colors">
              <Sparkles className="w-8 h-8 text-purple-500 mb-3" />
              <h3 className="font-bold text-white mb-1">Paid</h3>
              <p className="text-slate-300 text-sm">Full access to all premium tools</p>
            </div>
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 hover:border-red-500/50 transition-colors">
              <Crown className="w-8 h-8 text-red-500 mb-3" />
              <h3 className="font-bold text-white mb-1">Enterprise</h3>
              <p className="text-slate-300 text-sm">Custom solutions & dedicated support</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default MarketplaceHome;
