import React, { useState, useCallback, memo } from 'react';
import { X, ChevronDown } from 'lucide-react';

const FilterSection = memo(({ title, options, filterType, icon: Icon, isExpanded, selectedValues, onToggle, onFilterChange }) => (
  <div className="border-b border-slate-200 py-4">
    <button
      onClick={() => onToggle(filterType)}
      className="w-full flex items-center justify-between hover:bg-slate-50 p-2 rounded transition-colors"
    >
      <div className="flex items-center gap-2">
        {Icon && <Icon className="w-4 h-4 text-indigo-600" />}
        <span className="font-semibold text-slate-700">{title}</span>
        {selectedValues.length > 0 && (
          <span className="ml-2 px-2 py-1 bg-indigo-100 text-indigo-700 text-xs rounded-full font-medium">
            {selectedValues.length}
          </span>
        )}
      </div>
      <ChevronDown
        className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
      />
    </button>

    {isExpanded && (
      <div className="mt-3 space-y-2 pl-2">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={selectedValues.includes(option)}
              onChange={() => onFilterChange(filterType, option)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600"
            />
            <span className="text-sm text-slate-600 group-hover:text-slate-900">
              {option}
            </span>
          </label>
        ))}
      </div>
    )}
  </div>
));

FilterSection.displayName = 'FilterSection';

const AdvancedFilters = memo(({ filters, onChange, onReset }) => {
  const [expandedSections, setExpandedSections] = useState({
    category: true,
    useCase: true,
    toolType: true,
    industry: true,
    accessLevel: true,
  });

  const toggleSection = useCallback((section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  }, []);

  const handleFilterChange = useCallback((filterType, value) => {
    const currentFilters = filters[filterType] || [];
    const newFilters = currentFilters.includes(value)
      ? currentFilters.filter(v => v !== value)
      : [...currentFilters, value];

    onChange({
      ...filters,
      [filterType]: newFilters.length > 0 ? newFilters : []
    });
  }, [filters, onChange]);

  const hasActiveFilters = Object.values(filters).some(v => Array.isArray(v) ? v.length > 0 : false);

  return (
    <aside className="w-full md:w-64 flex-shrink-0">
      <div className="sticky top-4 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Filters</h2>
          {hasActiveFilters && (
            <button
              onClick={() => {
                onReset();
                setExpandedSections({
                  category: true,
                  useCase: true,
                  toolType: true,
                  industry: true,
                  accessLevel: true,
                });
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              Clear All
            </button>
          )}
        </div>

        {/* Filter Groups */}
        <div className="space-y-1">
          <FilterSection
            title="Category"
            filterType="category"
            options={['Content Creation', 'Business Tools', 'AI Agents', 'Personal Growth']}
            isExpanded={expandedSections.category}
            selectedValues={filters.category || []}
            onToggle={toggleSection}
            onFilterChange={handleFilterChange}
          />
          <FilterSection
            title="Tool Type"
            filterType="toolType"
            options={['Generator', 'Assistant', 'Planner', 'Analyzer', 'Agent']}
            isExpanded={expandedSections.toolType}
            selectedValues={filters.toolType || []}
            onToggle={toggleSection}
            onFilterChange={handleFilterChange}
          />
          <FilterSection
            title="Use Case"
            filterType="useCase"
            options={['content', 'productivity', 'sales', 'personal', 'hiring']}
            isExpanded={expandedSections.useCase}
            selectedValues={filters.useCase || []}
            onToggle={toggleSection}
            onFilterChange={handleFilterChange}
          />
          <FilterSection
            title="Industry"
            filterType="industry"
            options={['Marketing', 'E-commerce', 'Content Marketing', 'Sales', 'HR', 'Enterprise', 'Startup', 'Small Business']}
            isExpanded={expandedSections.industry}
            selectedValues={filters.industry || []}
            onToggle={toggleSection}
            onFilterChange={handleFilterChange}
          />
          <FilterSection
            title="Access Level"
            filterType="accessLevel"
            options={['Free', 'Premium', 'Paid', 'Enterprise']}
            isExpanded={expandedSections.accessLevel}
            selectedValues={filters.accessLevel || []}
            onToggle={toggleSection}
            onFilterChange={handleFilterChange}
          />
        </div>
      </div>
    </aside>
  );
});

AdvancedFilters.displayName = 'AdvancedFilters';

export default AdvancedFilters;
