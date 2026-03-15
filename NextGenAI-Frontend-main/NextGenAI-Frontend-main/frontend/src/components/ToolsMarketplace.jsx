import { useState, useMemo, useCallback, memo } from 'react';
import { TOOLS_CONFIG } from '../config/toolsConfig';
import { Crown, Sparkles, Search, ChevronRight } from 'lucide-react';

const ToolsMarketplace = memo(({ onSelectTool, userPlan }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Get all tools as array (memoized - TOOLS_CONFIG is static)
  const allTools = useMemo(() => Object.values(TOOLS_CONFIG), []);

  // Get categories (memoized)
  const categories = useMemo(() => ['all', ...new Set(allTools.map(tool => tool.category))], [allTools]);

  // Get featured tools
  const featuredTools = useMemo(() => allTools.filter(tool => tool.featured), [allTools]);

  // Filter tools based on search and category (memoized with deps)
  const filteredTools = useMemo(() => allTools.filter(tool => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = !query || tool.title.toLowerCase().includes(query) ||
                         tool.description.toLowerCase().includes(query);
    const matchesCategory = selectedCategory === 'all' || tool.category === selectedCategory;
    return matchesSearch && matchesCategory;
  }), [allTools, searchQuery, selectedCategory]);

  // Group tools by access type (memoized)
  const agentTools = useMemo(() => allTools.filter(tool => tool.isAgent), [allTools]);
  const advancedTools = useMemo(() => allTools.filter(tool => !tool.isAgent && tool.isPremium), [allTools]);
  const starterTools = useMemo(() => allTools.filter(tool => !tool.isAgent && !tool.isPremium), [allTools]);

  const getCreditBadge = (tool) => {
    if (tool.isAgent) {
      return (
        <div className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold">
          <Sparkles className="w-3 h-3" />
          {tool.creditCost} credits
        </div>
      );
    }
    if (tool.isPremium) {
      return (
        <div className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded-lg text-xs font-semibold">
          <Crown className="w-3 h-3" />
          {tool.creditCost} credits
        </div>
      );
    }
    return (
      <div className="px-2 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold">
        {tool.creditCost} credits
      </div>
    );
  };

  const ToolCard = ({ tool, compact = false }) => {
    const Icon = tool.icon;
    return (
      <div
        onClick={() => onSelectTool(tool.id)}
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
            {getCreditBadge(tool)}
          </div>
          
          <h3 className={compact ? 'text-base font-bold text-slate-900 mb-1 group-hover:text-indigo-600 transition-colors' : 'text-lg font-bold text-slate-900 mb-2 group-hover:text-indigo-600 transition-colors'}>
            {tool.title}
          </h3>
          
          <p className={compact ? 'text-xs text-slate-600 mb-2 line-clamp-2' : 'text-sm text-slate-600 mb-3 line-clamp-2'}>
            {tool.description}
          </p>

          <div className="flex items-center justify-between">
            <span className={compact ? 'text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded' : 'text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded'}>
              {tool.category}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-6">
      {/* Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        {/* Search Bar */}
        <div className="max-w-2xl">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search for tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white border-2 border-slate-200 rounded-xl focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {categories.map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-lg font-medium text-sm whitespace-nowrap transition-all ${
                selectedCategory === category
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {category === 'all' ? 'All Tools' : category}
            </button>
          ))}
        </div>

        {/* Credit Cost Info */}
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4 border border-indigo-200">
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="px-2 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold">2 credits</div>
              <span className="text-slate-700">Standard Tools</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-2 py-1 bg-amber-100 text-amber-700 rounded-lg text-xs font-semibold flex items-center gap-1">
                <Crown className="w-3 h-3" />
                3 credits
              </div>
              <span className="text-slate-700">Premium Tools</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-2 py-1 bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                5 credits
              </div>
              <span className="text-slate-700">AI Agents</span>
            </div>
          </div>
        </div>
      </div>

      {/* All Tools or Search Results */}
      {searchQuery || selectedCategory !== 'all' ? (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">
            {searchQuery ? `Search Results (${filteredTools.length})` : selectedCategory}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTools.length > 0 ? (
              filteredTools.map(tool => <ToolCard key={tool.id} tool={tool} />)
            ) : (
              <div className="col-span-full text-center py-12">
                <p className="text-slate-500">No tools found matching your search</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        // Access Type Sections
        <div className="space-y-10">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-accent/20 dark:bg-accent/30"></div>
                <h2 className="text-2xl font-bold text-foreground dark:text-white">Starter Tools</h2>
              </div>
              <span className="text-sm text-muted-foreground dark:text-white font-medium">{starterTools.length} tools</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {starterTools.map(tool => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-premium" />
                <h2 className="text-2xl font-bold text-foreground dark:text-white">Advanced Tools</h2>
              </div>
              <span className="text-sm text-muted-foreground dark:text-white font-medium">{advancedTools.length} tools</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {advancedTools.map(tool => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-agent" />
                <h2 className="text-2xl font-bold text-foreground dark:text-white">AI Agents</h2>
              </div>
              <span className="text-sm text-muted-foreground dark:text-white font-medium">{agentTools.length} tools</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {agentTools.map(tool => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </div>

        </div>
      )}
    </div>
  );
});

ToolsMarketplace.displayName = 'ToolsMarketplace';

export default ToolsMarketplace;
