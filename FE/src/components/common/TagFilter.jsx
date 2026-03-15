import React, { useState, useEffect } from 'react';
import { Search, Filter, X, Tag } from 'lucide-react';

const TagFilter = ({ 
  allTags = [], 
  selectedTags = [], 
  onTagsChange, 
  searchTerm = '', 
  onSearchChange,
  onClearAll 
}) => {
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);

  useEffect(() => {
    setLocalSearchTerm(searchTerm);
  }, [searchTerm]);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setLocalSearchTerm(value);
    onSearchChange(value);
  };

  const handleTagToggle = (tag) => {
    if (selectedTags.includes(tag)) {
      onTagsChange(selectedTags.filter(t => t !== tag));
    } else {
      onTagsChange([...selectedTags, tag]);
    }
  };

  const handleClearAll = () => {
    onTagsChange([]);
    onSearchChange('');
    setLocalSearchTerm('');
    onClearAll();
  };

  const getTagColor = (tag) => {
    // Same color logic as TagManager
    const tagCategories = {
      'Quality': ['High Quality', 'Low Quality', 'Excellent', 'Poor', 'Good', 'Average'],
      'Style': ['Realistic', 'Cartoon', 'Anime', 'Cinematic', 'Artistic', 'Abstract'],
      'Content': ['Action', 'Drama', 'Comedy', 'Horror', 'Sci-Fi', 'Fantasy', 'Nature', 'Urban'],
      'Technical': ['Smooth Motion', 'Jittery', 'Good Lighting', 'Poor Lighting', 'Stable Camera', 'Shaky Camera'],
      'Mood': ['Happy', 'Sad', 'Dark', 'Bright', 'Energetic', 'Calm', 'Mysterious', 'Romantic'],
      'Elements': ['Character', 'Landscape', 'Object', 'Text', 'Animation', 'Special Effects']
    };

    for (const [category, tags] of Object.entries(tagCategories)) {
      if (tags.includes(tag)) {
        switch (category) {
          case 'Quality': return 'bg-green-600/20 text-green-300 border-green-600/30';
          case 'Style': return 'bg-purple-600/20 text-purple-300 border-purple-600/30';
          case 'Content': return 'bg-blue-600/20 text-blue-300 border-blue-600/30';
          case 'Technical': return 'bg-orange-600/20 text-orange-300 border-orange-600/30';
          case 'Mood': return 'bg-pink-600/20 text-pink-300 border-pink-600/30';
          case 'Elements': return 'bg-cyan-600/20 text-cyan-300 border-cyan-600/30';
          default: return 'bg-gray-600/20 text-gray-300 border-gray-600/30';
        }
      }
    }
    return 'bg-gray-600/20 text-gray-300 border-gray-600/30';
  };

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 mb-6">
      <div className="flex items-center gap-4 mb-4">
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-gray-400" />
          <span className="text-sm text-gray-300">Search & Filter</span>
        </div>
        {(selectedTags.length > 0 || localSearchTerm) && (
          <button
            onClick={handleClearAll}
            className="text-xs text-gray-400 hover:text-gray-300 flex items-center gap-1"
          >
            <X className="w-3 h-3" />
            Clear All
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative mb-4">
        <input
          type="text"
          className="w-full bg-gray-700 border border-gray-600 rounded-md p-3 text-gray-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          placeholder="Search videos by prompt, comments, or tags..."
          value={localSearchTerm}
          onChange={handleSearchChange}
        />
        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
      </div>

      {/* Tag Filter */}
      <div className="relative">
        <button
          onClick={() => setShowFilterDropdown(!showFilterDropdown)}
          className="flex items-center gap-2 text-sm text-gray-300 hover:text-white transition-colors"
        >
          <Filter className="w-4 h-4" />
          Filter by Tags ({selectedTags.length})
        </button>

        {showFilterDropdown && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-gray-800 border border-gray-600 rounded-md shadow-lg z-20 max-h-64 overflow-y-auto">
            <div className="p-3">
              <div className="text-xs text-gray-400 mb-2">Select tags to filter by:</div>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => handleTagToggle(tag)}
                    className={`px-2 py-1 rounded text-xs border transition-all flex items-center gap-1 ${
                      selectedTags.includes(tag)
                        ? `${getTagColor(tag)} ring-2 ring-blue-500`
                        : `${getTagColor(tag)} hover:opacity-80`
                    }`}
                  >
                    <Tag className="w-3 h-3" />
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Active Filters Display */}
      {(selectedTags.length > 0 || localSearchTerm) && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs text-gray-400">Active filters:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {localSearchTerm && (
              <span className="px-2 py-1 bg-blue-600/20 text-blue-300 text-xs rounded border border-blue-600/30 flex items-center gap-1">
                <Search className="w-3 h-3" />
                "{localSearchTerm}"
                <button
                  onClick={() => {
                    setLocalSearchTerm('');
                    onSearchChange('');
                  }}
                  className="hover:bg-white/20 rounded-full p-0.5 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedTags.map((tag) => (
              <span 
                key={tag}
                className={`px-2 py-1 text-xs rounded border flex items-center gap-1 ${getTagColor(tag)}`}
              >
                <Tag className="w-3 h-3" />
                {tag}
                <button
                  onClick={() => handleTagToggle(tag)}
                  className="hover:bg-white/20 rounded-full p-0.5 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TagFilter;
