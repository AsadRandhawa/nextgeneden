import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Grid, List, Search } from 'lucide-react';
import AdvancedFilters from '../components/AdvancedFilters';
import { TOOLS_CONFIG } from '../config/toolsConfig';

const ToolListingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [sortBy, setSortBy] = useState('popularity');
  const [filters, setFilters] = useState({
    category: searchParams.get('category') ? [searchParams.get('category')] : [],
    toolType: [],
    useCase: [],
    industry: [],
    accessLevel: []
  });
  const [searchQuery, setSearchQuery] = useState('');

  const allTools = useMemo(() => Object.values(TOOLS_CONFIG), []);

  // Filter tools
  const filteredTools = useMemo(() => {
    let result = allTools;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(tool =>
        tool.title.toLowerCase().includes(query) ||
        tool.description.toLowerCase().includes(query) ||
        tool.category.toLowerCase().includes(query)
      );
    }

    // Category filter
    if (filters.category.length > 0) {
      result = result.filter(tool => filters.category.includes(tool.category));
    }

    // Tool Type filter
    if (filters.toolType.length > 0) {
      result = result.filter(tool => filters.toolType.includes(tool.toolType));
    }

    // Use Case filter
    if (filters.useCase.length > 0) {
      result = result.filter(tool => filters.useCase.includes(tool.useCase));
    }

    // Industry filter
    if (filters.industry.length > 0) {
      result = result.filter(tool =>
        tool.industry && tool.industry.some(ind => filters.industry.includes(ind))
      );
    }

    // Access Level filter
    if (filters.accessLevel.length > 0) {
      result = result.filter(tool => filters.accessLevel.includes(tool.accessLevel));
    }

    return result;
  }, [allTools, searchQuery, filters]);

  // Sort tools
  const sortedTools = useMemo(() => {
    const sorted = [...filteredTools];
    switch (sortBy) {
      case 'name':
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'newest':
        sorted.sort((a, b) => (b.id?.length || 0) - (a.id?.length || 0));
        break;
      case 'free':
        sorted.sort((a, b) => (a.accessLevel === 'Free' ? -1 : 1));
        break;
      case 'popularity':
      default:
        sorted.sort((a, b) => {
          if (a.popularity === 'trending' && b.popularity !== 'trending') return -1;
          if (a.popularity !== 'trending' && b.popularity === 'trending') return 1;
          if (a.featured && !b.featured) return -1;
          if (!a.featured && b.featured) return 1;
          return 0;
        });
    }
    return sorted;
  }, [filteredTools, sortBy]);

  const handleFilterReset = useCallback(() => {
    setFilters({
      category: [],
      toolType: [],
      useCase: [],
      industry: [],
      accessLevel: []
    });
  }, []);

  const ToolCard = ({ tool }) => {
    const Icon = tool.icon;
    const accessColor = {
      'Free': 'bg-blue-100 text-blue-700',
      'Premium': 'bg-amber-100 text-amber-700',
      'Paid': 'bg-purple-100 text-purple-700',
      'Enterprise': 'bg-red-100 text-red-700'
    }[tool.accessLevel] || 'bg-slate-100 text-slate-700';

    if (viewMode === 'list') {
      return (
        <div
          onClick={() => navigate(`/marketplace/tools/${tool.id}`)}
          className="group bg-white rounded-lg border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all duration-200 cursor-pointer p-4 flex items-center gap-4"
        >
          <div className="bg-gradient-to-br from-indigo-100 to-purple-100 rounded-lg p-3 flex-shrink-0 group-hover:scale-105 transition-transform">
            <Icon className="w-6 h-6 text-indigo-600" />
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
              {tool.title}
            </h3>
            <p className="text-sm text-slate-600 line-clamp-1">
              {tool.description}
            </p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className="text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded">
                {tool.category}
              </span>
              <span className="text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded">
                {tool.toolType}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <span className={`${accessColor} rounded-lg text-xs font-semibold px-3 py-1 whitespace-nowrap`}>
              {tool.accessLevel}
            </span>
            <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
          </div>
        </div>
      );
    }

    return (
      <div
        onClick={() => navigate(`/marketplace/tools/${tool.id}`)}
        className="group bg-white rounded-xl border-2 border-slate-200 hover:border-indigo-400 hover:shadow-lg transition-all duration-200 cursor-pointer overflow-hidden h-full flex flex-col"
      >
        <div className="p-5 flex-1 flex flex-col">
          <div className="flex items-start justify-between mb-3">
            <div className="bg-gradient-to-br from-indigo-100 to-purple-100 rounded-xl p-2.5 group-hover:scale-110 transition-transform">
              <Icon className="w-6 h-6 text-indigo-600" />
            </div>
            <span className={`${accessColor} rounded-lg text-xs font-semibold px-2 py-1`}>
              {tool.accessLevel}
            </span>
          </div>

          <h3 className="text-lg font-bold text-slate-900 mb-2 group-hover:text-indigo-600 transition-colors flex-1">
            {tool.title}
          </h3>

          <p className="text-sm text-slate-600 mb-3 line-clamp-2 flex-1">
            {tool.description}
          </p>

          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded">
              {tool.category}
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Tool Marketplace</h1>
          <p className="text-slate-600">
            Showing <span className="font-semibold">{sortedTools.length}</span> of <span className="font-semibold">{allTools.length}</span> tools
          </p>
        </div>

        {/* Search and Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
          {/* Mobile Filter Drawer Toggle */}
          <div className="lg:hidden">
            <button className="w-full flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
              <Search className="w-5 h-5 text-slate-600" />
              <span className="text-sm font-semibold text-slate-700">Filters</span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="lg:col-span-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Filters Sidebar - Desktop Only */}
          <div className="hidden lg:block">
            <AdvancedFilters
              filters={filters}
              onChange={setFilters}
              onReset={handleFilterReset}
            />
          </div>

          {/* Tools Grid */}
          <div className="flex-1">
            {/* Toolbar */}
            <div className="flex items-center justify-between mb-6 bg-white p-4 rounded-lg border border-slate-200">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-indigo-100 text-indigo-600'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Grid view"
                >
                  <Grid className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded transition-colors ${
                    viewMode === 'list'
                      ? 'bg-indigo-100 text-indigo-600'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="List view"
                >
                  <List className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-700">Sort by:</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                >
                  <option value="popularity">Popularity</option>
                  <option value="name">Name (A-Z)</option>
                  <option value="newest">Newest</option>
                  <option value="free">Free First</option>
                </select>
              </div>
            </div>

            {/* Tools Display */}
            {sortedTools.length > 0 ? (
              <div className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                  : 'space-y-3'
              }>
                {sortedTools.map(tool => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-1">No tools found</h3>
                <p className="text-slate-600">Try adjusting your filters or search query</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ToolListingPage;
