import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Tag, Search, Filter } from 'lucide-react';

const TagManager = ({ 
  video, 
  onTagsUpdate, 
  allTags = [], 
  onAllTagsUpdate,
  isOpen = false,
  onClose 
}) => {
  const [localTags, setLocalTags] = useState(video?.tags || []);
  const [newTag, setNewTag] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestedTags, setSuggestedTags] = useState([]);
  const inputRef = useRef(null);

  // Predefined tag categories
  const tagCategories = {
    'Quality': ['High Quality', 'Low Quality', 'Excellent', 'Poor', 'Good', 'Average'],
    'Style': ['Realistic', 'Cartoon', 'Anime', 'Cinematic', 'Artistic', 'Abstract'],
    'Content': ['Action', 'Drama', 'Comedy', 'Horror', 'Sci-Fi', 'Fantasy', 'Nature', 'Urban'],
    'Technical': ['Smooth Motion', 'Jittery', 'Good Lighting', 'Poor Lighting', 'Stable Camera', 'Shaky Camera'],
    'Mood': ['Happy', 'Sad', 'Dark', 'Bright', 'Energetic', 'Calm', 'Mysterious', 'Romantic'],
    'Elements': ['Character', 'Landscape', 'Object', 'Text', 'Animation', 'Special Effects']
  };

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    // Filter suggestions based on search term
    if (searchTerm.length > 0) {
      const filtered = allTags.filter(tag => 
        tag.toLowerCase().includes(searchTerm.toLowerCase()) && 
        !localTags.includes(tag)
      );
      setSuggestedTags(filtered.slice(0, 10));
      setShowSuggestions(true);
    } else {
      setSuggestedTags([]);
      setShowSuggestions(false);
    }
  }, [searchTerm, allTags, localTags]);

  const handleAddTag = (tag) => {
    const trimmedTag = tag.trim();
    if (trimmedTag && !localTags.includes(trimmedTag)) {
      const updatedTags = [...localTags, trimmedTag];
      setLocalTags(updatedTags);
      onTagsUpdate(updatedTags);
      
      // Add to global tags if not already present
      if (!allTags.includes(trimmedTag)) {
        onAllTagsUpdate([...allTags, trimmedTag]);
      }
    }
    setNewTag('');
    setSearchTerm('');
    setShowSuggestions(false);
  };

  const handleRemoveTag = (tagToRemove) => {
    const updatedTags = localTags.filter(tag => tag !== tagToRemove);
    setLocalTags(updatedTags);
    onTagsUpdate(updatedTags);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestedTags.length > 0) {
        handleAddTag(suggestedTags[0]);
      } else if (newTag.trim()) {
        handleAddTag(newTag);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setSearchTerm('');
    }
  };

  const getTagColor = (tag) => {
    // Color coding based on tag categories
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <Tag className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-medium text-white">Manage Tags</h2>
            <span className="text-sm text-gray-400">for Video {video?.id}</span>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-300 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[calc(80vh-120px)] overflow-y-auto">
          {/* Current Tags */}
          <div>
            <h3 className="text-gray-300 font-medium mb-3">Current Tags</h3>
            <div className="flex flex-wrap gap-2">
              {localTags.length > 0 ? (
                localTags.map((tag, index) => (
                  <span 
                    key={index}
                    className={`px-3 py-1 rounded-full text-sm border flex items-center gap-2 ${getTagColor(tag)}`}
                  >
                    {tag}
                    <button
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:bg-white/20 rounded-full p-0.5 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No tags added yet</p>
              )}
            </div>
          </div>

          {/* Add New Tag */}
          <div>
            <h3 className="text-gray-300 font-medium mb-3">Add New Tag</h3>
            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                className="w-full bg-gray-700 border border-gray-600 rounded-md p-3 text-gray-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Type to search existing tags or add new ones..."
                value={newTag}
                onChange={(e) => {
                  setNewTag(e.target.value);
                  setSearchTerm(e.target.value);
                }}
                onKeyPress={handleKeyPress}
                onFocus={() => setShowSuggestions(true)}
              />
              
              {/* Suggestions Dropdown */}
              {showSuggestions && (suggestedTags.length > 0 || searchTerm.length > 0) && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-600 rounded-md shadow-lg z-10 max-h-48 overflow-y-auto">
                  {suggestedTags.length > 0 ? (
                    suggestedTags.map((tag, index) => (
                      <button
                        key={index}
                        className="w-full px-3 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 flex items-center gap-2"
                        onClick={() => handleAddTag(tag)}
                      >
                        <Tag className="w-3 h-3" />
                        {tag}
                      </button>
                    ))
                  ) : searchTerm.length > 0 ? (
                    <button
                      className="w-full px-3 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 flex items-center gap-2"
                      onClick={() => handleAddTag(newTag)}
                    >
                      <Plus className="w-3 h-3" />
                      Add "{newTag}"
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          {/* Tag Categories */}
          <div>
            <h3 className="text-gray-300 font-medium mb-3">Quick Add from Categories</h3>
            <div className="space-y-4">
              {Object.entries(tagCategories).map(([category, tags]) => (
                <div key={category}>
                  <h4 className="text-gray-400 text-sm font-medium mb-2">{category}</h4>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <button
                        key={tag}
                        onClick={() => handleAddTag(tag)}
                        disabled={localTags.includes(tag)}
                        className={`px-2 py-1 rounded text-xs border transition-all ${
                          localTags.includes(tag)
                            ? 'bg-gray-700 text-gray-500 border-gray-600 cursor-not-allowed'
                            : `${getTagColor(tag)} hover:opacity-80 cursor-pointer`
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-700 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-300 bg-gray-700 rounded-md hover:bg-gray-600 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default TagManager;
