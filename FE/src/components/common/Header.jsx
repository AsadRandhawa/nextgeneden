import { Moon, Sun, Menu, X, ChevronDown, Video, Settings } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import SmoothTabSwitch from './SmoothTabSwitch';
import { getVideoModels } from '../../services/videoService';

const Header = ({ 
  activeTab, 
  setActiveTab, 
  selectedVideoModel, 
  onVideoModelChange, 
  selectedPromptsForGeneration,
  referenceImages = [], 
  hasRefinedOnce = false 
}) => {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showVideoModelDropdown, setShowVideoModelDropdown] = useState(false);
  const [videoModels, setVideoModels] = useState({});
  const [loadingModels, setLoadingModels] = useState(true);
  const navigate = useNavigate();
  const mobileMenuRef = useRef(null);
  const hamburgerRef = useRef(null);
  const videoModelDropdownRef = useRef(null);
  
  // Check if user has images uploaded
  const hasImages = referenceImages && referenceImages.length > 0;
  
  // Check if user has refined prompts
  const hasRefinedPrompts = hasRefinedOnce && selectedPromptsForGeneration && selectedPromptsForGeneration.size > 0;
  
  // Check if user can select video models
  const canSelectVideoModel = (hasImages || hasRefinedPrompts) || 
                              (Object.keys(videoModels).length > 1 && !loadingModels);
  
  // Build allowlist set from user profile if provided
  const allowedVideoModelsSet = Array.isArray(user?.allowedVideoModels) && user.allowedVideoModels.length > 0
    ? new Set(user.allowedVideoModels)
    : null;
  
  // Determine which type of models to show
  const getModelType = () => {
    if (hasImages) return 'image-to-video';
    if (hasRefinedPrompts) return 'text-to-video';
    return 'none';
  };

  // Fetch and filter video models based on current state
  useEffect(() => {
    const fetchVideoModels = async () => {
      try {
        setLoadingModels(true);
        const response = await getVideoModels();
        if (response.success && response.models) {
          
          // Filter models based on current state
          const filteredModels = {};
          const modelType = getModelType();
          
          Object.entries(response.models).forEach(([key, model]) => {
            if (model.available) {
              // Enforce allowlist by model name if provided
              if (allowedVideoModelsSet && !allowedVideoModelsSet.has('All')) {
                const modelName = model.name || key;
                if (!allowedVideoModelsSet.has(modelName)) {
                  return; // Skip disallowed models
                }
              }
              if (modelType === 'image-to-video' && model.category === 'image-to-video') {
                filteredModels[key] = model;
              } else if (modelType === 'text-to-video' && model.category === 'text-to-video') {
                filteredModels[key] = model;
              } else if (modelType === 'none') {
                // Show all video models when no specific type is required
                if (model.category === 'text-to-video' || model.category === 'image-to-video') {
                  filteredModels[key] = model;
                }
              }
            }
          });
          
          // Add "None" option
          filteredModels['none'] = {
            name: 'None',
            description: 'No video model selected',
            category: 'none',
            provider: 'none',
            service: 'none'
          };
          
          setVideoModels(filteredModels);
          
          // Reset selected model if it's no longer valid for current state
          if (selectedVideoModel && selectedVideoModel !== 'none' && !filteredModels[selectedVideoModel]) {
            if (onVideoModelChange) {
              onVideoModelChange('none');
            }
          }
        }
      } catch (error) {
        console.error('Error fetching video models:', error);
      } finally {
        setLoadingModels(false);
      }
    };

    fetchVideoModels();
  }, [referenceImages, hasRefinedOnce]);

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showMobileMenu && 
          mobileMenuRef.current && 
          !mobileMenuRef.current.contains(event.target) &&
          hamburgerRef.current &&
          !hamburgerRef.current.contains(event.target)) {
        setShowMobileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMobileMenu]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showVideoModelDropdown && 
          videoModelDropdownRef.current && 
          !videoModelDropdownRef.current.contains(event.target)) {
        setShowVideoModelDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showVideoModelDropdown]);

  const handleVideoModelSelect = (modelKey) => {    
    if (onVideoModelChange) {
      onVideoModelChange(modelKey);
    }
    setShowVideoModelDropdown(false);
  };

  // Get a shortened label for the dropdown button while preserving full name on hover
  const getDropdownButtonShortText = (maxLength = 28) => {
    const baseText = getDropdownButtonText();
    // If a specific model is selected, prefer its name for truncation
    const selectedName = videoModels[selectedVideoModel]?.name;
    const label = selectedVideoModel && selectedVideoModel !== 'none' && selectedName
      ? selectedName
      : baseText;
    if (!label) return '';
    if (label.length <= maxLength) return label;
    return label.slice(0, Math.max(0, maxLength - 1)) + '…';
  };

  // Get dropdown title based on current state
  const getDropdownTitle = () => {
    if (!hasImages && !hasRefinedPrompts) {
      if (Object.keys(videoModels).length > 1) {
        return "Select a video model to generate videos";
      }
      return "Upload images OR refine prompts to enable video model selection";
    }
    if (hasImages && hasRefinedPrompts) {
      return "Select an image-to-video model (with prompts)";
    }
    if (hasImages) {
      return "Select an image-to-video model";
    }
    if (hasRefinedPrompts) {
      return "Select a text-to-video model";
    }
    return "";
  };

  // Get dropdown button text
  const getDropdownButtonText = () => {
    if (loadingModels) return 'Loading Models...';
    if (!hasImages && !hasRefinedPrompts) {
      if (Object.keys(videoModels).length > 1) { 
        return videoModels[selectedVideoModel]?.name || 'Select Video Model';
      }
      return 'Upload Images OR Refine Prompts';
    }
    if (hasImages && hasRefinedPrompts) {
      return videoModels[selectedVideoModel]?.name || 'Select Image-to-Video Model (with prompts)';
    }
    if (hasImages) return videoModels[selectedVideoModel]?.name || 'Select Image-to-Video Model';
    if (hasRefinedPrompts) return videoModels[selectedVideoModel]?.name || 'Select Text-to-Video Model';
    return 'Select Video Model';
  };

  const tabs = [
    { id: 'image', label: 'Image' },
    { id: 'video', label: 'Video' },
    { id: 'review', label: 'Review' }
  ];
  
  return (
    <header className={`${
      activeTab === 'review' 
        ? 'bg-black border-gray-800' 
        : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'
    } border-b transition-colors duration-300`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* We use justify-center on mobile, and justify-between on desktop to balance the tabs and controls */}
        <div className="flex justify-center md:justify-between items-center py-3 sm:py-4 relative">
          
          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center justify-center flex-1">
            <SmoothTabSwitch
              tabs={tabs}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              isDarkMode={activeTab === 'review'}
            />
          </nav>
          
          {/* Controls - Desktop */}
          <div className="hidden md:flex items-center gap-2 sm:gap-3 lg:gap-4 flex-shrink-0 absolute right-0">
            {/* Admin Button */}
            {user?.isAdmin && (
              <button
                onClick={() => {
                  if (window.location.pathname === '/admin-generate') {
                    navigate('/admin');
                  } else {
                    navigate('/admin-generate');
                  }
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all duration-300 text-sm font-medium ${
                  activeTab === 'review'
                    ? 'bg-gray-800 border-gray-700 text-white hover:bg-gray-700'
                    : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
                title={window.location.pathname === '/admin-generate' ? 'Go to Admin Panel' : 'Access Admin Generation Tools'}
              >
                {window.location.pathname === '/admin-generate' ? (
                  <>
                    <Settings size={16} />
                    Admin Panel
                  </>
                ) : (
                  <>
                    <Video size={16} />
                    Generate Video
                  </>
                )}
              </button>
            )}
            
            {/* Video Model Dropdown - Only show on video tab */}
            {activeTab === 'video' && (
              <div className="relative flex-shrink-0" ref={videoModelDropdownRef}>
                <button
                  onClick={() => canSelectVideoModel && !loadingModels && setShowVideoModelDropdown(!showVideoModelDropdown)}
                  disabled={!canSelectVideoModel || loadingModels}
                  className={`flex items-center gap-2 px-2 sm:px-3 py-2 rounded-lg border transition-all duration-300 text-xs sm:text-sm min-w-0 ${
                    canSelectVideoModel && !loadingModels
                      ? activeTab === 'review'
                        ? 'bg-gray-800 border-gray-700 text-white hover:bg-gray-700'
                        : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700'
                      : activeTab === 'review'
                        ? 'bg-gray-800 border-gray-700 text-gray-400 cursor-not-allowed'
                        : 'bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-500 cursor-not-allowed'
                  }`}
                  title={selectedVideoModel && selectedVideoModel !== 'none' 
                    ? (videoModels[selectedVideoModel]?.name || '')
                    : getDropdownTitle()}
                >
                  <span className="font-medium max-w-[140px] sm:max-w-[180px] lg:max-w-[220px] truncate inline-block align-middle">
                    {getDropdownButtonShortText(16)}
                  </span>
                  <ChevronDown className={`w-3 h-3 sm:w-4 sm:h-4 transition-transform duration-300 flex-shrink-0 ${
                    showVideoModelDropdown ? 'rotate-180' : ''
                  }`} />
                </button>
                
                {/* Video Model Dropdown Menu */}
                {showVideoModelDropdown && canSelectVideoModel && !loadingModels && (
                  <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50 max-h-64 overflow-y-auto">
                    {Object.entries(videoModels).length > 0 ? (
                      Object.entries(videoModels).map(([key, model]) => (
                        <button
                          key={key}
                          onClick={() => handleVideoModelSelect(key)}
                          className={`w-full text-left px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200 ${
                            selectedVideoModel === key
                              ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                              : 'text-gray-700 dark:text-gray-300'
                          }`}
                        >
                          <div className="font-medium">{model.name}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {model.description}
                          </div>
                          <div className="text-xs text-blue-500 dark:text-blue-400 mt-1">
                            {model.category} • {model.provider}
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="px-4 py-3 text-gray-500 dark:text-gray-400 text-sm">
                        {hasImages ? 'No image-to-video models available' : 'No text-to-video models available'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile Menu Button - Top Left */}
          <div className="md:hidden absolute left-0 flex items-center gap-2 flex-shrink-0">
            <button
              ref={hamburgerRef}
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className={`p-1.5 sm:p-2 rounded-full transition-colors duration-300 ${
                activeTab === 'review'
                  ? 'text-white hover:bg-gray-800'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {showMobileMenu ? <X size={18} className="sm:w-5 sm:h-5" /> : <Menu size={18} className="sm:w-5 sm:h-5" />}
            </button>
          </div>
          
          {/* Mobile Navigation Tabs (Centered) */}
          <div className="md:hidden flex-1 flex justify-center">
             <SmoothTabSwitch
                tabs={tabs}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDarkMode={activeTab === 'review'}
                isMobile={true}
              />
          </div>

        </div>

        {/* Mobile Dropdown Menu */}
        {showMobileMenu && (
          <div 
            ref={mobileMenuRef}
            className={`md:hidden border-t ${
              activeTab === 'review' 
                ? 'border-gray-800' 
                : 'border-gray-200 dark:border-gray-700'
            } py-3 sm:py-4`}
          >
            {/* Mobile Admin Button */}
            {user?.isAdmin && (
              <div className="mb-3 sm:mb-4">
                <button
                  onClick={() => {
                    if (window.location.pathname === '/admin-generate') {
                      navigate('/admin');
                    } else {
                      navigate('/admin-generate');
                    }
                    setShowMobileMenu(false);
                  }}
                  className={`w-full flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg border transition-all duration-300 text-xs sm:text-sm font-medium ${
                    activeTab === 'review'
                      ? 'bg-gray-800 border-gray-700 text-white hover:bg-gray-700'
                      : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {window.location.pathname === '/admin-generate' ? (
                    <>
                      <Settings size={14} className="sm:w-4 sm:h-4" />
                      Admin Panel
                    </>
                  ) : (
                    <>
                      <Video size={14} className="sm:w-4 sm:h-4" />
                      Generate Video
                    </>
                  )}
                </button>
              </div>
            )}
            
            {/* Mobile Video Model Dropdown */}
            {activeTab === 'video' && (
              <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <label className="block text-xs sm:text-sm font-medium text-gray-900 dark:text-white mb-1.5 sm:mb-2">
                  Video Model
                </label>
                <select
                  value={selectedVideoModel}
                  onChange={(e) => onVideoModelChange && onVideoModelChange(e.target.value)}
                  disabled={!canSelectVideoModel || loadingModels}
                  className={`w-full p-2 border rounded-lg text-xs sm:text-sm ${
                    canSelectVideoModel && !loadingModels
                      ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-500 cursor-not-allowed'
                  }`}
                  title={getDropdownTitle()}
                >
                  {loadingModels ? (
                    <option value="">Loading Models...</option>
                  ) : Object.entries(videoModels).length > 0 ? (
                    Object.entries(videoModels).map(([key, model]) => (
                      <option key={key} value={key}>
                        {model.name} - {model.description} ({model.category})
                      </option>
                    ))
                  ) : (
                    <option value="">{hasImages ? 'No image-to-video models available' : 'No text-to-video models available'}</option>
                  )}
                </select>
                {!canSelectVideoModel && (
                  <p className="text-xs text-gray-500 mt-1">
                    {getDropdownTitle()}
                  </p>
                )}
                {loadingModels && (
                  <p className="text-xs text-gray-500 mt-1">
                    Loading available models...
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;