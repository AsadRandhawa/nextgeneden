import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit, Copy, Trash2, AlertTriangle, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { 
  getSystemPrompts, 
  createSystemPrompt, 
  updateSystemPrompt, 
  duplicateSystemPrompt, 
  deleteSystemPrompt
} from '../../services/videoService';

const SystemPromptsTab = () => {
  const [prompts, setPrompts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrompt, setSelectedPrompt] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateLoading, setDuplicateLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    content: '',
    description: '',
    category: 'general',
    author_initials: 'DW'
  });
  const [isEditingName, setIsEditingName] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [sortField, setSortField] = useState('wilson_lower_bound');
  const [sortDirection, setSortDirection] = useState('desc');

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
          // If it's not valid JSON, try to format it manually
          try {
            // Handle common JSON formatting issues
            let cleaned = match
              .replace(/\s+/g, ' ') // Normalize whitespace
              .trim();
            
            // Add line breaks for better readability
            const formatted = cleaned
              .replace(/\{/g, '{\n  ')
              .replace(/,/g, ',\n  ')
              .replace(/\}/g, '\n}')
              .replace(/\n\s*\n/g, '\n'); // Remove extra blank lines
            
            formattedContent = formattedContent.replace(match, formatted);
          } catch (e2) {
            // If all else fails, leave as is
            console.warn('Could not format JSON:', e2);
          }
        }
      });
      
      return formattedContent;
    }
    
    return content;
  };

  useEffect(() => {
    loadPrompts();
  }, []);

  // Close dropdown when clicking outside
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
        // Select the first prompt by default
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
    setIsEditing(false);
    setIsEditingName(true);
    setSelectedPrompt({
      id: 'new',
      name: 'New System Prompt',
      content: '',
      version: '1.0',
      date: new Date().toLocaleDateString('en-US', { 
        month: '2-digit', 
        day: '2-digit', 
        year: '2-digit' 
      }),
      author_initials: 'DW',
      trials: 0,
      rank: '-'
    });
    setFormData({
      name: 'New System Prompt',
      content: '',
      description: '',
      category: 'general',
      author_initials: 'DW'
    });
  };

  const handleEdit = () => {
    setIsEditing(true);
    setIsCreating(false);
    setIsEditingName(true);
    setFormData({
      name: selectedPrompt.name,
      content: selectedPrompt.content,
      description: selectedPrompt.description,
      category: selectedPrompt.category,
      author_initials: selectedPrompt.author_initials
    });
    setShowDropdown(false);
  };

  const handleDuplicate = () => {
    if (!selectedPrompt) return;
    setShowDropdown(false);
    setShowDuplicateModal(true);
  };

  const handleDuplicateConfirm = async (newName = null) => {
    if (!selectedPrompt) return;
    
    try {
      setDuplicateLoading(true);
      
      // Determine version logic
      let version = '1.0';
      if (!newName || newName === selectedPrompt.name) {
        // Same name - increment version
        const currentVersion = parseFloat(selectedPrompt.version || '1.0');
        version = (currentVersion + 1).toString();
      }
      
      const newPrompt = await duplicateSystemPrompt(
        selectedPrompt.id, 
        newName || selectedPrompt.name,
        'DW',
        version
      );
      await loadPrompts();
      setSelectedPrompt(newPrompt);
      setShowDuplicateModal(false);
      
      if (newName && newName !== selectedPrompt.name) {
        toast.success(`Prompt duplicated as "${newName}" (version 1.0)!`);
      } else {
        toast.success(`Prompt duplicated as "${selectedPrompt.name}" (version ${version})!`);
      }
    } catch (error) {
      console.error('Error duplicating prompt:', error);
      toast.error('Failed to duplicate prompt: ' + error.message);
    } finally {
      setDuplicateLoading(false);
    }
  };

  const handleDuplicateCancel = () => {
    setShowDuplicateModal(false);
  };

  const handleDeleteClick = () => {
    if (!selectedPrompt) return;
    setShowDropdown(false);
    setShowDeleteConfirmation(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedPrompt) return;
    
    try {
      setDeleteLoading(true);
      await deleteSystemPrompt(selectedPrompt.id);
      await loadPrompts();
      setSelectedPrompt(null);
      setShowDeleteConfirmation(false);
      toast.success('Prompt deleted successfully!');
    } catch (error) {
      console.error('Error deleting prompt:', error);
      toast.error('Failed to delete prompt: ' + error.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteConfirmation(false);
  };

  const handleSave = async () => {
    try {
      if (isCreating) {
        const newPrompt = await createSystemPrompt(formData);
        const response = await getSystemPrompts();
        if (response.success) {
          setPrompts(response.prompts);
          const createdPrompt = response.prompts.find(p => p.id === newPrompt.id) || newPrompt;
          setSelectedPrompt(createdPrompt);
        }
        setIsCreating(false);
        setIsEditingName(false);
        toast.success(`Prompt "${formData.name}" created successfully (version 1.0)!`);
      } else if (isEditing) {
        const updatedPrompt = await updateSystemPrompt(selectedPrompt.id, formData);
        const response = await getSystemPrompts();
        if (response.success) {
          setPrompts(response.prompts);
          const editedPrompt = response.prompts.find(p => p.id === updatedPrompt.id) || updatedPrompt;
          setSelectedPrompt(editedPrompt);
        }
        setIsEditing(false);
        setIsEditingName(false);
        toast.success(`Prompt updated successfully (version ${updatedPrompt.version})!`);
      }
    } catch (error) {
      console.error('Error saving prompt:', error);
      toast.error('Failed to save prompt: ' + error.message);
    }
  };

  const handleCancel = () => {
    setIsCreating(false);
    setIsEditing(false);
    setIsEditingName(false);
    setShowDropdown(false);
    if (prompts.length > 0) {
      setSelectedPrompt(prompts[0]);
    }
    setFormData({
      name: '',
      content: '',
      description: '',
      category: 'general',
      author_initials: 'DW'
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading system prompts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">System Prompts Management</h2>
          <p className="text-gray-600">Manage and edit system prompts for video generation</p>
        </div>
        <button
          onClick={handleCreateNew}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus size={16} />
          New Prompt
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Panel - System Prompt List */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {/* Search */}
          <div className="p-4 border-b border-gray-200">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search prompts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Prompt Table */}
          <div className="overflow-x-auto max-h-96">
            <table className="w-full">
              <thead className="bg-gray-50 sticky top-0">
                <tr className="text-xs text-gray-600 border-b border-gray-200">
                  <th 
                    className="text-left p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                    onClick={() => handleSort('wilson_lower_bound')}
                  >
                    RANK {sortField === 'wilson_lower_bound' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-left p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                    onClick={() => handleSort('name')}
                  >
                    NAME {sortField === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-left p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                    onClick={() => handleSort('version')}
                  >
                    VER {sortField === 'version' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-left p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
                    onClick={() => handleSort('author_initials')}
                  >
                    AUTHOR {sortField === 'author_initials' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-left p-3 font-medium cursor-pointer hover:bg-gray-100 select-none"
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
                      selectedPrompt?.id === prompt.id ? 'bg-indigo-50' : ''
                    }`}
                    onClick={() => setSelectedPrompt(prompt)}
                  >
                    <td className="p-3 text-sm">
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
                    <td className="p-3 text-sm">
                      <div className="max-w-xs break-words">
                        {prompt.name}
                      </div>
                    </td>
                    <td className="p-3 text-sm">{prompt.version || '1.0'}</td>
                    <td className="p-3 text-sm">{prompt.author_initials || 'DW'}</td>
                    <td className="p-3 text-sm">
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
                        {Number(prompt?.usage_percentage ?? 0) > 0 && (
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

        {/* Right Panel - Selected Prompt Details */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {selectedPrompt ? (
            <>
              {/* Prompt Header */}
              <div className="p-4 border-b border-gray-200">
                <div className="flex justify-between items-start">
                  <div className="flex-1 min-w-0">
                    <div className="mb-2">
                      {isEditingName ? (
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData({...formData, name: e.target.value})}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              setIsEditingName(false);
                            } else if (e.key === 'Escape') {
                              setIsEditingName(false);
                              if (isEditing && selectedPrompt) {
                                setFormData({...formData, name: selectedPrompt.name});
                              }
                            }
                          }}
                          onBlur={() => {
                            if (formData.name.trim() === '') {
                              setFormData({...formData, name: isCreating ? 'New System Prompt' : selectedPrompt.name});
                            }
                            setIsEditingName(false);
                            if (isEditing && selectedPrompt) {
                              setSelectedPrompt({...selectedPrompt, name: formData.name.trim() || selectedPrompt.name});
                            }
                          }}
                          className="text-lg font-semibold bg-transparent border-b border-gray-300 focus:outline-none focus:border-indigo-500 px-1 py-1 w-full"
                          placeholder="Enter prompt name"
                          autoFocus
                        />
                      ) : (
                        <h3 
                          className="text-lg font-semibold cursor-pointer hover:bg-gray-50 px-1 py-1 rounded truncate"
                          onClick={() => {
                            if (isCreating || isEditing) {
                              setIsEditingName(true);
                            }
                          }}
                        >
                          {isCreating ? formData.name : (isEditing ? formData.name : selectedPrompt.name)}
                        </h3>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                      <span>VER {selectedPrompt.version || '1.0'}</span>
                      <span>PROMPT ID {selectedPrompt.id || '-'}</span>
                      <span>DATE {selectedPrompt.date || new Date().toLocaleDateString('en-US', { 
                        month: '2-digit', 
                        day: '2-digit', 
                        year: '2-digit' 
                      })}</span>
                      <span>AUTHOR {selectedPrompt.author_initials || 'DW'}</span>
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
                        TRIALS {(() => {
                          const trialsNum = Number(selectedPrompt?.trials ?? 0);
                          const totalUsesNum = Number(selectedPrompt?.total_uses ?? 0);
                          const value = (Number.isFinite(trialsNum) && trialsNum > 0)
                            ? trialsNum
                            : (Number.isFinite(totalUsesNum) && totalUsesNum > 0 ? totalUsesNum : 0);
                          return value === 0 ? '-' : value;
                        })()}
                        {Number(selectedPrompt?.usage_percentage ?? 0) > 0 && (
                          <span className="text-gray-500 ml-1">
                            ({Number(selectedPrompt.usage_percentage).toFixed(1)}%)
                          </span>
                        )}
                      </span>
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
                            onClick={handleEdit}
                            className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Edit size={14} />
                            Edit
                          </button>
                          <button
                            onClick={handleDuplicate}
                            className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Copy size={14} />
                            Duplicate
                          </button>
                          <button
                            onClick={handleDeleteClick}
                            className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2 text-red-600"
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Prompt Content */}
              <div className="p-4 flex-1 min-h-0">
                {/* JSON formatting indicator */}
                {/* {!isCreating && !isEditing && selectedPrompt?.content && /\{[\s\S]*?\}/g.test(selectedPrompt.content) && (
                  <div className="mb-2 text-xs text-gray-500 flex items-center gap-1">
                    <span>📄</span>
                    <span>JSON formatted for readability</span>
                  </div>
                )} */}
                <textarea
                  value={isCreating || isEditing ? formData.content : formatContentForDisplay(selectedPrompt.content)}
                  onChange={(e) => {
                    if (isCreating || isEditing) {
                      setFormData({...formData, content: e.target.value});
                    }
                  }}
                  placeholder={isCreating ? "Add new prompt..." : ""}
                  readOnly={!isCreating && !isEditing}
                  className="w-full h-64 p-3 border border-gray-300 rounded resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-mono"
                />
              </div>

              {/* Action Buttons */}
              <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                <button
                  onClick={handleCancel}
                  disabled={!isCreating && !isEditing}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={!isCreating && !isEditing}
                  className="px-4 py-2 bg-indigo-600 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  Save
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400 h-64">
              Select a prompt to view details
            </div>
          )}
        </div>
      </div>

      {/* Duplicate Modal */}
      {showDuplicateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <Copy className="h-6 w-6 text-indigo-600" />
                <h3 className="text-lg font-medium text-gray-900">Duplicate System Prompt</h3>
              </div>
              <button 
                onClick={handleDuplicateCancel}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6">
              <p className="text-sm text-gray-700 mb-4">
                Duplicate <span className="font-semibold">{selectedPrompt?.name}</span>?
              </p>
              
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <div className="text-sm text-gray-600">
                  <div className="flex justify-between mb-2">
                    <span>Current Name:</span>
                    <span className="font-medium truncate ml-2">{selectedPrompt?.name}</span>
                  </div>
                  <div className="flex justify-between mb-2">
                    <span>Current Version:</span>
                    <span className="font-medium">{selectedPrompt?.version || '1.0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Author:</span>
                    <span className="font-medium">{selectedPrompt?.author_initials || 'DW'}</span>
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Name (optional)
                </label>
                <input
                  type="text"
                  id="duplicateName"
                  placeholder="Enter new name or leave empty to use same name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">
                  • Leave empty to use same name (version will increment from {selectedPrompt?.version || '1.0'})<br/>
                  • Enter new name to create version 1.0<br/>
                  • Author will be set to: DW
                </p>
              </div>
            </div>
            
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                type="button"
                onClick={handleDuplicateCancel}
                disabled={duplicateLoading}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  const newName = document.getElementById('duplicateName')?.value?.trim() || null;
                  handleDuplicateConfirm(newName);
                }}
                disabled={duplicateLoading}
                className={`px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium ${
                  duplicateLoading 
                    ? 'bg-indigo-400 cursor-not-allowed' 
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {duplicateLoading ? 'Duplicating...' : 'Duplicate Prompt'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirmation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-red-600" />
                <h3 className="text-lg font-medium text-gray-900">Delete System Prompt</h3>
              </div>
              <button 
                onClick={handleDeleteCancel}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6">
              <p className="text-sm text-gray-700 mb-4">
                Are you sure you want to delete <span className="font-semibold">{selectedPrompt?.name}</span>? 
                This action cannot be undone.
              </p>
              
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <div className="text-sm text-gray-600">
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
            
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                type="button"
                onClick={handleDeleteCancel}
                disabled={deleteLoading}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
              <button 
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className={`px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium ${
                  deleteLoading 
                    ? 'bg-red-400 cursor-not-allowed' 
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {deleteLoading ? 'Deleting...' : 'Delete Prompt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemPromptsTab;
