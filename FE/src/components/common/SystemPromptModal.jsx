import React, { useState, useEffect, useRef } from 'react';
import { X, Search, Plus, Edit, Copy, Trash2, AlertTriangle } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../../contexts/AuthContext';
import { 
  getSystemPrompts, 
  createSystemPrompt, 
  updateSystemPrompt, 
  duplicateSystemPrompt, 
  deleteSystemPrompt,
  deleteOwnSystemPrompt,
  rateSystemPrompt,
  getSystemPromptRatings,
  getSystemPromptUsageStats,
  getVersionHistory
} from '../../services/videoService';

const SystemPromptModal = ({ isOpen, onClose, onSystemPromptSelect }) => {
  const { user } = useAuth();
  const [prompts, setPrompts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrompt, setSelectedPrompt] = useState(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    content: '',
    description: '',
    category: 'general',
    author_initials: ''
  });
  const [isEditingName, setIsEditingName] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [sortField, setSortField] = useState('wilson_lower_bound');
  const [sortDirection, setSortDirection] = useState('desc');
  const textareaRef = useRef(null);
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const userAuthorInitials = userData.name?.substring(0, 2).toUpperCase() || 'DW';
  const currentUserId = userData.id || userData.user_id || user?.id || user?.user_id || null;
  const canEditSystemPrompts = true;

  // Compute Wilson lower bound from 3-level ratings using exact specification
  // Weighted approach: positive=1, neutral=0.5, negative=0
  // Uses raw proportion without doubling counts for better accuracy
  const computeWilsonLowerBound = (prompt) => {
    const z = 1.96; // 95% confidence
    const pos = Number(prompt?.positive_ratings ?? 0);
    const neu = Number(prompt?.neutral_ratings ?? 0);
    const neg = Number(prompt?.negative_ratings ?? 0);
    const n = pos + neu + neg;
    
    if (!Number.isFinite(n) || n <= 0) return 0;
    
    // Weighted approach: positive=1, neutral=0.5, negative=0
    const weightedPos = pos * 1 + neu * 0.5;
    const phat = weightedPos / n;
    
    const denominator = 1 + (z * z) / n;
    
    // Wilson Lower Bound formula (95% confidence)
    const numerator = phat + (z * z) / (2 * n) - 
                     z * Math.sqrt((phat * (1 - phat) + (z * z) / (4 * n)) / n);
    
    const lowerBound = numerator / denominator;
    if (!Number.isFinite(lowerBound) || lowerBound < 0) return 0;
    return Math.max(0, Math.min(1, lowerBound));
  };

  // Function to format JSON content for display
  const formatContentForDisplay = (content) => {
    if (!content) return '';
    
    // Check if content contains JSON patterns
    const jsonPattern = /\{[\s\S]*?\}/g;
    const matches = content.match(jsonPattern);
    
    if (matches) {
      let formattedContent = content;
      
      matches.forEach(match => {
        try {
          // Clean up the match first (remove extra whitespace)
          const cleanedMatch = match.trim();
          
          // Try to parse and format the JSON
          const parsed = JSON.parse(cleanedMatch);
          const formatted = JSON.stringify(parsed, null, 2);
          formattedContent = formattedContent.replace(match, formatted);
        } catch (e) {
          try {
            let cleaned = match
              .replace(/\s+/g, ' ') 
              .trim();
              const formatted = cleaned
              .replace(/\{/g, '{\n  ')
              .replace(/,/g, ',\n  ')
              .replace(/\}/g, '\n}')
              .replace(/\n\s*\n/g, '\n'); 
            
            formattedContent = formattedContent.replace(match, formatted);
          } catch (e2) {
            console.warn('Could not format JSON:', e2);
          }
        }
      });
      
      return formattedContent;
    }
    
    return content;
  };

  useEffect(() => {
    if (isOpen) {
      setIsAnimating(true);
      loadPrompts();
    } else {
      setIsAnimating(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDropdown && !event.target.closest('.dropdown-container')) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDropdown]);

  const loadPrompts = async () => {
    try {
      setLoading(true);
      const response = await getSystemPrompts();
      if (response.success) {
        const incomingPrompts = Array.isArray(response.prompts) ? response.prompts : [];
        // Compute total uses to derive usage percentage per prompt
        const totalUses = incomingPrompts.reduce((sum, p) => {
          const trialsNum = Number(p?.trials ?? 0);
          const totalUsesNum = Number(p?.total_uses ?? 0);
          const value = (Number.isFinite(trialsNum) && trialsNum > 0)
            ? trialsNum
            : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
          return sum + value;
        }, 0);

        const enriched = incomingPrompts.map((p) => {
          const trialsNum = Number(p?.trials ?? 0);
          const totalUsesNum = Number(p?.total_uses ?? 0);
          const uses = (Number.isFinite(trialsNum) && trialsNum > 0)
            ? trialsNum
            : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
          const usage_percentage = totalUses > 0 ? (uses / totalUses) * 100 : 0;

          // Prefer backend-provided wilson value if valid; else compute dynamically
          let wlb = Number(p?.wilson_lower_bound ?? 0);
          if (!Number.isFinite(wlb) || wlb <= 0) {
            wlb = computeWilsonLowerBound(p);
          }

          return { ...p, usage_percentage, wilson_lower_bound: wlb };
        });

        // Sort by Wilson rank descending for default order
        const sortedByRank = [...enriched].sort((a, b) => Number(b.wilson_lower_bound || 0) - Number(a.wilson_lower_bound || 0));

        setPrompts(sortedByRank);
        // Select highest-ranked by default when modal opens
        if (sortedByRank.length > 0 && !selectedPrompt) {
          setSelectedPrompt(sortedByRank[0]);
        }
      }
    } catch (error) {
      console.error('Error loading prompts:', error);
      toast.error('Failed to load system prompts');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    setIsCreating(true);
    setIsDuplicating(false);
    setIsEditingName(true);
    setSelectedPrompt({
      id: 'new',
      name: 'New System Prompt',
      content: '',
      version: '1.0',
      date: new Date().toLocaleDateString('en-US', { 
        month: '2-digit', 
        day: '2-digit', 
        year: 'numeric' 
      }),
      author_initials: userAuthorInitials,
      created_by: currentUserId,
      trials: 0,
      rank: '-'
    });
    setFormData({
      name: 'New System Prompt',
      content: '',
      description: '',
      category: 'general',
      author_initials: userAuthorInitials,
      created_by: currentUserId,
      version: '1.0' // Ensure new prompts start at version 1.0
    });
  };

  const handleDuplicateAndEdit = () => {
    if (!selectedPrompt) return;
    setIsDuplicating(true);
    setIsCreating(false);
    setIsEditingName(true);
    
    // Calculate new version: current version + 1
    const currentVersion = parseFloat(selectedPrompt.version || '1.0');
    const newVersion = (currentVersion + 1).toFixed(1);
    
    const formDataToSet = {
      name: selectedPrompt.name,
      content: selectedPrompt.content,
      description: selectedPrompt.description,
      category: selectedPrompt.category,
      author_initials: userAuthorInitials, // Set author to current user
      created_by: currentUserId, // Set created_by to current user
      version: newVersion, // Increment version
      date: new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })
    };    
    setFormData(formDataToSet);
    setShowDropdown(false);
  };



  const handleDeleteClick = () => {
    if (!selectedPrompt) return;
    setShowDropdown(false); // Close dropdown when delete is clicked
    setShowDeleteConfirmation(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedPrompt) return;
    
    try {
      setDeleteLoading(true);
      // Check ownership and trials for delete permission
      const ownerInitials = (selectedPrompt?.author_initials || selectedPrompt?.author || '').toString();
      const isOwnerByInitials = ownerInitials === userAuthorInitials;
      const isOwnerById = (selectedPrompt?.created_by ?? null) && (selectedPrompt.created_by === (userData.id || userData.user_id || user?.id || user?.user_id || null));
      
      // Handle trials: null, "-", 0, or any falsy value should be treated as 0
      const rawTrials = (selectedPrompt?.trials ?? selectedPrompt?.total_uses ?? 0);
      const trialsNum = typeof rawTrials === 'string' ? 
        (rawTrials === '-' || rawTrials === '' ? 0 : parseInt(rawTrials || '0', 10)) : 
        (rawTrials || 0);

      if (user?.isAdmin) {
        // Admins can delete any prompt
        await deleteSystemPrompt(selectedPrompt.id);
      } else if ((isOwnerByInitials || isOwnerById) && trialsNum === 0) {
        // Users can delete their own prompts only if trials = 0
        await deleteOwnSystemPrompt(selectedPrompt.id);
      } else {
        throw new Error('You are not allowed to delete this prompt');
      }
      await loadPrompts();
      setSelectedPrompt(null); // Clear selected prompt after deletion
      setShowDeleteConfirmation(false);
      toast.success('Prompt deleted successfully!');
    } catch (error) {
      console.error('Error deleting prompt:', error);
      // Handle backend policy denying non-admin deletes
      const msg = (error?.message || '').toString();
      if (msg.includes('Only admins can delete')) {
        toast.error('You do not have permission to delete this prompt. Only admins can delete system prompts.');
        // Hide the delete confirmation and prevent showing the delete option again
        setShowDeleteConfirmation(false);
        setSelectedPrompt(prev => prev ? { ...prev, can_delete: false } : prev);
      } else {
        toast.error('Failed to delete prompt: ' + msg);
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteConfirmation(false);
  };

  const handleSave = async () => {
    try {
      setSaveLoading(true);
      if (isCreating) {
        const newPrompt = await createSystemPrompt(formData);
        // Load prompts and then set the selected prompt
        const response = await getSystemPrompts();
        if (response.success) {
          setPrompts(response.prompts);
          // Find the newly created prompt
          const createdPrompt = response.prompts.find(p => p.id === newPrompt.id) || newPrompt;
          setSelectedPrompt(createdPrompt);
        }
        setIsCreating(false);
        setIsEditingName(false);
        toast.success(`Prompt "${formData.name}" created successfully (version ${newPrompt?.version || 1})!`);
      } else if (isDuplicating) {
        // Create a new prompt (duplicate with both name and content editable)
        const newPrompt = await createSystemPrompt(formData);
        const response = await getSystemPrompts();
        if (response.success) {
          setPrompts(response.prompts);
          const createdPrompt = response.prompts.find(p => p.id === newPrompt.id) || newPrompt;
          setSelectedPrompt(createdPrompt);
        }
        setIsDuplicating(false);
        setIsEditingName(false);
        toast.success(`Prompt duplicated as "${formData.name}" (version ${newPrompt?.version || formData.version || ((parseFloat(selectedPrompt?.version || '1') + 1))})!`);
      }
    } catch (error) {
      console.error('Error saving prompt:', error);
      toast.error('Failed to save prompt: ' + error.message);
    } finally {
      setSaveLoading(false);
    }
  };

  const handleCancel = () => {
    setIsCreating(false);
    setIsDuplicating(false);
    setIsEditingName(false);
    setShowDropdown(false);
    if (prompts.length > 0) {
      setSelectedPrompt(prompts[0]);
    }
    // Reset form data
    setFormData({
      name: '',
      content: '',
      description: '',
      category: 'general',
      author_initials: userAuthorInitials
    });
  };

  // Handle sorting
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Sort and filter prompts
  const filteredAndSortedPrompts = prompts
    .filter(prompt =>
      prompt.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      let aValue, bValue;
      
      switch (sortField) {
        case 'wilson_lower_bound':
          aValue = a.wilson_lower_bound || 0;
          bValue = b.wilson_lower_bound || 0;
          break;
        case 'name':
          aValue = a.name?.toLowerCase() || '';
          bValue = b.name?.toLowerCase() || '';
          break;
        case 'version':
          aValue = parseFloat(a.version || '0');
          bValue = parseFloat(b.version || '0');
          break;
        case 'date':
          aValue = new Date(a.date || a.created_at || 0);
          bValue = new Date(b.date || b.created_at || 0);
          break;
        case 'author_initials':
          aValue = a.author_initials || '';
          bValue = b.author_initials || '';
          break;
        case 'trials':
          aValue = a.trials || a.total_uses || 0;
          bValue = b.trials || b.total_uses || 0;
          break;
        default:
          return 0;
      }
      
      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

  if (!isOpen) return null;

  return (
    <>
      <div className={`fixed inset-0 bg-black transition-opacity duration-300 flex items-center justify-center z-50 p-2 sm:p-4 ${
        isOpen ? 'bg-opacity-50 opacity-100' : 'bg-opacity-0 opacity-0 pointer-events-none'
      }`}>
        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-10 rounded-lg">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-gray-300 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600 font-medium">Loading system prompts...</p>
            </div>
          </div>
        )}
        <div className={`bg-white text-black rounded-xl w-full max-w-6xl h-full sm:h-5/6 flex flex-col transform transition-all duration-300 shadow-2xl ${
          isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        }`}>
          {/* Header */}
          <div className="flex items-center p-3 sm:p-4 border-b border-gray-300 flex-shrink-0">
            <h2 className="text-base sm:text-lg font-semibold">System Prompt</h2>
            <div className="p-3 sm:p-4 border-b border-gray-300 flex-shrink-0">
                <div className="flex items-center gap-3">
                  {/* <h3 className="font-medium text-sm sm:text-base whitespace-nowrap">System Prompt</h3> */}
                  <div className="flex-1" />
                <div className="relative w-48 sm:w-60">
                    <Search size={14} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-6 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <button
                    onClick={handleCreateNew}
                    className="flex items-center gap-1 px-3 py-2 bg-black text-white rounded-lg text-sm hover:bg-gray-800 transition-colors shadow-sm whitespace-nowrap"
                    title="Create new system prompt"
                  >
                    <Plus size={14} className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                </div>
              </div>
            <button
              onClick={onClose}
              className="p-1 sm:p-2 hover:bg-gray-100 rounded ml-auto"
            >
              <X size={18} className="sm:w-5 sm:h-5" />
            </button>
          </div>

          <div className="flex flex-col lg:flex-row flex-1 min-h-0">
            <div className="w-full lg:w-1/2 border-b lg:border-b-0 lg:border-r border-gray-300 flex flex-col min-h-0">
              {/* Search and New Button */}
              {/* <div className="p-3 sm:p-4 border-b border-gray-300 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <h3 className="font-medium text-sm sm:text-base whitespace-nowrap">System Prompt</h3>
                  <div className="flex-1" />
                  <div className="relative w-56 sm:w-72">
                    <Search size={14} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-6 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <button
                    onClick={handleCreateNew}
                    className="flex items-center gap-1 px-3 py-2 bg-black text-white rounded-lg text-sm hover:bg-gray-800 transition-colors shadow-sm whitespace-nowrap"
                    title="Create new system prompt"
                  >
                    <Plus size={14} className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                </div>
              </div> */}

              {/* Prompt Table */}
              <div className="flex-1 overflow-y-auto min-h-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-full">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr className="text-xs text-gray-600 border-b border-gray-200">
                        <th 
                          className="text-left p-2 sm:p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                          onClick={() => handleSort('wilson_lower_bound')}
                        >
                          RANK {sortField === 'wilson_lower_bound' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                        <th 
                          className="text-left p-2 sm:p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                          onClick={() => handleSort('name')}
                        >
                          NAME {sortField === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                        <th 
                          className="text-left p-2 sm:p-3 font-medium hidden sm:table-cell cursor-pointer hover:bg-gray-100 select-none"
                          onClick={() => handleSort('version')}
                        >
                          VER {sortField === 'version' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                        <th 
                          className="text-left p-2 sm:p-3 font-medium hidden lg:table-cell cursor-pointer hover:bg-gray-100 select-none"
                          onClick={() => handleSort('date')}
                        >
                          DATE {sortField === 'date' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                        <th 
                          className="text-left p-2 sm:p-3 font-medium hidden sm:table-cell cursor-pointer hover:bg-gray-100 select-none"
                          onClick={() => handleSort('author_initials')}
                        >
                          AUTHOR {sortField === 'author_initials' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                        <th 
                          className="text-left p-2 sm:p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                          onClick={() => handleSort('trials')}
                        >
                          TRIALS {sortField === 'trials' && (sortDirection === 'asc' ? '↑' : '↓')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAndSortedPrompts.map((prompt, index) => (
                        <tr
                          key={prompt.id}
                          className={`border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${
                            selectedPrompt?.id === prompt.id ? 'bg-blue-50' : ''
                          }`}
                          onClick={() => setSelectedPrompt(prompt)}
                        >
                          <td className="p-2 sm:p-3 text-xs sm:text-sm">
                            {(() => {
                              const trialsNum = Number(prompt?.trials ?? 0);
                              const totalUsesNum = Number(prompt?.total_uses ?? 0);
                              const uses = (Number.isFinite(trialsNum) && trialsNum > 0)
                                ? trialsNum
                                : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
                              const pos = Number(prompt?.positive_ratings ?? 0);
                              const neu = Number(prompt?.neutral_ratings ?? 0);
                              const neg = Number(prompt?.negative_ratings ?? 0);
                              const reviews = pos + neu + neg;
                              return (index < 5 && uses > 0 && reviews > 0) ? (index + 1) : '-';
                            })()}
                          </td>
                          <td className="p-2 sm:p-3 text-xs sm:text-sm">
                            <div className="max-w-xs break-words">
                              {prompt.name}
                            </div>
                          </td>
                          <td className="p-2 sm:p-3 text-xs sm:text-sm hidden sm:table-cell">{prompt.version || '1.0'}</td>
                          <td className="p-2 sm:p-3 text-xs sm:text-sm hidden lg:table-cell">
                            {prompt.date || new Date().toLocaleDateString('en-US', { 
                              month: '2-digit', 
                              day: '2-digit', 
                              year: 'numeric' 
                            })}
                          </td>
                          <td className="p-2 sm:p-3 text-xs sm:text-sm hidden sm:table-cell">{prompt.author_initials || 'DW'}</td>
                          <td className="p-2 sm:p-3 text-xs sm:text-sm">
                            <div className="flex flex-col">
                              <span>
                                {(() => {
                                  const trialsNum = Number(prompt?.trials ?? 0);
                                  const totalUsesNum = Number(prompt?.total_uses ?? 0);
                                  const value = (Number.isFinite(trialsNum) && trialsNum > 0)
                                    ? trialsNum
                                    : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
                                  return value === 0 ? '-' : value;
                                })()}
                              </span>
                              {prompt.usage_percentage > 0 && (
                                <span className="text-gray-500 text-xs">
                                  ({Number(prompt.usage_percentage).toFixed(1)}%)
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right Panel - Selected Prompt Details */}
            <div className="w-full lg:w-1/2 flex flex-col min-h-0">
              {selectedPrompt ? (
                <>
                  {/* Prompt Header */}
                  <div className="p-3 sm:p-4 border-b border-gray-300 flex-shrink-0">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <div className="mb-2">
                          {isEditingName ? (
                            <input
                              type="text"
                              value={formData.name}
                              onChange={(e) => {
                                if (!saveLoading) {
                                  setFormData({...formData, name: e.target.value});
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  setIsEditingName(false);
                                } else if (e.key === 'Escape') {
                                  setIsEditingName(false);
                                  // Reset name to original if duplicating
                                  if (isDuplicating && selectedPrompt) {
                                    setFormData({...formData, name: selectedPrompt.name});
                                  }
                                }
                              }}
                              onBlur={() => {
                                if (formData.name.trim() === '') {
                                  setFormData({...formData, name: isCreating ? 'New System Prompt' : selectedPrompt.name});
                                }
                                setIsEditingName(false);
                                // Update selectedPrompt name if duplicating
                                if (isDuplicating && selectedPrompt) {
                                  setSelectedPrompt({...selectedPrompt, name: formData.name.trim() || selectedPrompt.name});
                                }
                              }}
                              disabled={saveLoading}
                              className={`text-base sm:text-lg font-semibold bg-transparent border-b border-gray-300 focus:outline-none focus:border-blue-500 px-1 py-1 w-full ${
                                saveLoading ? 'opacity-50 cursor-not-allowed' : ''
                              }`}
                              placeholder="Enter prompt name"
                              autoFocus
                            />
                          ) : (
                            <h3 
                              className={`text-base sm:text-lg font-semibold truncate ${
                                isDuplicating ? 'cursor-pointer hover:bg-gray-50 px-1 py-1 rounded' : ''
                              }`}
                              onClick={() => {
                                if (isCreating || isDuplicating) {
                                  setIsEditingName(true);
                                }
                              }}
                            >
                              {isCreating ? formData.name : (isDuplicating ? formData.name : selectedPrompt.name)}
                            </h3>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 sm:gap-4 text-xs sm:text-sm text-gray-600">
                          <span>VER {selectedPrompt.version || '1.0'}</span>
                          <span className="hidden sm:inline">PROMPT ID {selectedPrompt.id || '-'}</span>
                          <span className="hidden lg:inline">DATE {selectedPrompt.date || new Date().toLocaleDateString('en-US', { 
                            month: '2-digit', 
                            day: '2-digit', 
                            year: 'numeric' 
                          })}</span>
                          <span className="hidden sm:inline">AUTHOR {selectedPrompt.author_initials || 'DW'}</span>
                          <span>
                            RANK {(() => {
                              const rankIndex = filteredAndSortedPrompts.findIndex(p => p.id === selectedPrompt.id);
                              const trialsNum = Number(selectedPrompt?.trials ?? 0);
                              const totalUsesNum = Number(selectedPrompt?.total_uses ?? 0);
                              const uses = (Number.isFinite(trialsNum) && trialsNum > 0)
                                ? trialsNum
                                : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
                              const pos = Number(selectedPrompt?.positive_ratings ?? 0);
                              const neu = Number(selectedPrompt?.neutral_ratings ?? 0);
                              const neg = Number(selectedPrompt?.negative_ratings ?? 0);
                              const reviews = pos + neu + neg;
                              return (rankIndex >= 0 && rankIndex < 5 && uses > 0 && reviews > 0) ? (rankIndex + 1) : '-';
                            })()}
                          </span>
                          <span>
                            {(() => {
                              const trialsNum = Number(selectedPrompt?.trials ?? 0);
                              const totalUsesNum = Number(selectedPrompt?.total_uses ?? 0);
                              const value = (Number.isFinite(trialsNum) && trialsNum > 0)
                                ? trialsNum
                                : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
                              return `TRIALS ${value === 0 ? '-' : value}`;
                            })()}
                            {Number(selectedPrompt?.usage_percentage ?? 0) > 0 && (
                              <span className="text-gray-500 ml-1">
                                ({Number(selectedPrompt.usage_percentage).toFixed(1)}%)
                              </span>
                            )}
                          </span>
                          <span>💬 {Number(selectedPrompt?.comments_count ?? 0) > 0 ? Number(selectedPrompt.comments_count) : '-'}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <div className="relative dropdown-container">
                          <button 
                            onClick={() => setShowDropdown(!showDropdown)}
                            className="p-1 hover:bg-gray-100 rounded"
                          >
                            ⋯
                          </button>
                          
                          {showDropdown && (
                            <div className="absolute right-0 top-full mt-1 bg-white border border-gray-300 rounded shadow-lg z-10 min-w-[150px] animate-in fade-in-0 zoom-in-95 duration-150">
                              <button
                                onClick={handleDuplicateAndEdit}
                                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                              >
                                <Copy size={14} />
                                Duplicate & Edit
                              </button>
                              {/* Show delete only if admin OR prompt owned by current user and zero trials */}
                              {(user?.isAdmin || (
                                (() => {
                                  const currentUserId = (userData.id || userData.user_id || user?.id || user?.user_id || null);
                                  const ownerId = (selectedPrompt?.created_by ?? selectedPrompt?.createdBy ?? null);
                                  const isOwnerById = ownerId !== null && String(ownerId) === String(currentUserId);
                                  
                                  // Handle trials: null, "-", 0, or any falsy value should be treated as 0
                                  const rawTrials = (selectedPrompt?.trials ?? selectedPrompt?.total_uses ?? 0);
                                  const trialsNum = typeof rawTrials === 'string' ? 
                                    (rawTrials === '-' || rawTrials === '' ? 0 : parseInt(rawTrials || '0', 10)) : 
                                    (rawTrials || 0);
                                  
                                  return isOwnerById && trialsNum === 0;
                                })()
                              )) && selectedPrompt?.can_delete !== false && (
                                <button
                                  onClick={handleDeleteClick}
                                  className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2 text-red-600"
                                >
                                  <Trash2 size={14} />
                                  Delete
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Prompt Content */}
                  <div className="flex-1 p-4 min-h-0">
                    {/* JSON formatting indicator */}
                    {/* {!isCreating && !isDuplicating && selectedPrompt?.content && /\{[\s\S]*?\}/g.test(selectedPrompt.content) && (
                      <div className="mb-2 text-xs text-gray-500 flex items-center gap-1">
                        <span>📄</span>
                        <span>JSON formatted for readability</span>
                      </div>
                    )} */}
                    <textarea
                      ref={textareaRef}
                      value={isCreating || isDuplicating ? formData.content : formatContentForDisplay(selectedPrompt.content)}
                      onChange={(e) => {
                        if ((isCreating || isDuplicating) && !saveLoading) {
                          setFormData({...formData, content: e.target.value});
                        }
                      }}
                      placeholder={isCreating || isDuplicating ? "Add new prompt..." : ""}
                      readOnly={!isCreating && !isDuplicating || saveLoading}
                      className={`w-full h-full p-4 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono ${
                        saveLoading ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      style={{ minHeight: '300px' }}
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="p-4 border-t border-gray-300 flex justify-end gap-3 flex-shrink-0">
                    {!isCreating && !isDuplicating && (
                      <button
                        onClick={() => {
                          onSystemPromptSelect(selectedPrompt);
                        }}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium transition-colors"
                      >
                        Use This System Prompt
                      </button>
                    )}
                    {(isCreating || isDuplicating) && (
                      <>
                        <button
                          onClick={handleCancel}
                          className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleSave}
                          disabled={saveLoading}
                          className={`px-4 py-2 text-white rounded-lg text-sm flex items-center gap-2 transition-colors ${
                            saveLoading 
                              ? 'bg-gray-400 cursor-not-allowed' 
                              : 'bg-black hover:bg-gray-800'
                          }`}
                        >
                          {saveLoading && (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          )}
                          {saveLoading ? 'Saving...' : (isDuplicating ? 'Save Duplicate' : 'Save')}
                        </button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-400 min-h-0">
                  Select a prompt to view details
                </div>
              )}
            </div>
          </div>
        </div>
      </div>


      {/* Delete Confirmation Modal */}
      {showDeleteConfirmation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex-shrink-0">
                  <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6 text-red-600" />
                </div>
                <h3 className="text-base sm:text-lg font-medium text-gray-900">Delete System Prompt</h3>
              </div>
              <button 
                onClick={handleDeleteCancel}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={18} className="sm:w-5 sm:h-5" />
              </button>
            </div>
            
            <div className="p-4 sm:p-6">
              <p className="text-sm sm:text-base text-gray-700 mb-4">
                Are you sure you want to delete <span className="font-semibold">{selectedPrompt?.name}</span>? 
                This action cannot be undone.
              </p>
              
              <div className="bg-gray-50 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
                <div className="text-xs sm:text-sm text-gray-600">
                  <div className="flex justify-between mb-2">
                    <span>Name:</span>
                    <span className="font-medium truncate ml-2">{selectedPrompt?.name}</span>
                  </div>
                  <div className="flex justify-between mb-2">
                    <span>Version:</span>
                    <span className="font-medium">{selectedPrompt?.version || '1.0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Author:</span>
                    <span className="font-medium">{selectedPrompt?.author_initials || 'DW'}</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 p-4 sm:p-6 border-t border-gray-200">
              <button
                type="button"
                onClick={handleDeleteCancel}
                disabled={deleteLoading}
                className="px-3 sm:px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
              <button 
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className={`px-3 sm:px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium flex items-center gap-2 ${
                  deleteLoading 
                    ? 'bg-red-400 cursor-not-allowed' 
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {deleteLoading && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                )}
                {deleteLoading ? 'Deleting...' : 'Delete Prompt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SystemPromptModal;