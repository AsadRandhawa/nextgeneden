import React, { useState, useRef, useEffect } from 'react';
import { X, Copy, Download, ExternalLink, Play, Pause, Maximize2, Trash2 } from 'lucide-react';

const VideoDetailsModal = ({ video, isOpen, selected_llms, llmModelName, onClose, onDownload, onDelete, onNavigateToSystemPrompt, onSaveReview }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [localRating, setLocalRating] = useState('');
  const [localComments, setLocalComments] = useState('');
  const [isAnimating, setIsAnimating] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const timer = setTimeout(() => {
        setIsAnimating(false);
      }, 10);
      return () => clearTimeout(timer);
    } else {
      setIsAnimating(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsAnimating(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Reset animation state when component unmounts
  useEffect(() => {
    return () => {
      setIsAnimating(false);
      setShouldRender(false);
    };
  }, []);

  // Update local state when video changes
  useEffect(() => {
    if (video) {
      setLocalRating(video.rating || '');
      setLocalComments(video.comments || '');
    }
  }, [video]);

  // Handle escape key to close modal
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape' && isOpen) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen]);

  if (!shouldRender || !video) return null;

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  const handleFullscreen = () => {
    if (!isFullscreen) {
      // Enter fullscreen mode
      const modal = document.querySelector('.video-modal-fullscreen');
      if (modal && modal.requestFullscreen) {
        modal.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      // Exit fullscreen mode
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  const handleVideoClick = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        videoRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleVideoPlay = () => {
    setIsPlaying(true);
  };

  const handleVideoPause = () => {
    setIsPlaying(false);
  };

  const handleDelete = async () => {
    if (onDelete) {
      await onDelete(video.id);
      setShowDeleteConfirm(false);
      onClose();
    }
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <div className={`fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4 transition-all duration-300 ${
      isAnimating ? 'opacity-0' : 'opacity-100'
    }`}>
      <div className={`video-modal-fullscreen bg-gray-900 text-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden transform transition-all duration-300 ${
        isAnimating ? 'scale-95 opacity-0 translate-y-4' : 'scale-100 opacity-100 translate-y-0'
      } ${isFullscreen ? 'fixed inset-0 max-w-none max-h-none rounded-none' : ''}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <div className="flex items-center space-x-4">
            <h2 className="text-lg font-medium text-gray-300">
              Video ID <span className="text-white">{video.id}</span>
            </h2>
            {localRating && (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-400">Rating:</span>
                <div className="w-8 h-8 bg-green-500/20 border border-green-500 rounded-full flex items-center justify-center text-sm">
                  {localRating}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center space-x-4 text-sm text-gray-400">
            <div className="flex flex-col items-end">
              <span className="text-gray-500">
                {llmModelName && llmModelName !== 'Unknown Model' ? 'LLM Model' : 'Prompt Type'}
              </span>
              <span className="text-gray-300">
                {llmModelName && llmModelName !== 'Unknown Model' ? llmModelName : 'User Prompt'}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-gray-500">Video Model</span>
              <span className="text-gray-300">{video.videoModel || 'kling-v2.1-12v-standard'}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-gray-500">Date & Time</span>
              <span className="text-gray-300">{video.dateTime || '26/08/2025, 08:58:32'}</span>
            </div>
            <button
              onClick={handleClose}
              className="text-gray-500 hover:text-gray-300 transition-colors p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex max-h-[calc(90vh-80px)] overflow-hidden">
          {/* Left Side - Video and Content */}
          <div className="flex-1 p-6 overflow-y-auto">
            {/* Video Player */}
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden mb-6">
              {video.videoUrl ? (
                <video
                  ref={videoRef}
                  src={video.videoUrl}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={handleVideoClick}
                  onPlay={handleVideoPlay}
                  onPause={handleVideoPause}
                  muted
                  loop
                />
              ) : (
                <img
                  src={video.thumbnail}
                  alt={`Video ${video.id}`}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={handleVideoClick}
                />
              )}
              
              {/* Play button overlay */}
              <button 
                className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                onClick={handleVideoClick}
              >
                <div className="w-16 h-16 bg-white bg-opacity-90 rounded-full flex items-center justify-center">
                  {isPlaying ? (
                    <Pause className="w-8 h-8 text-black" />
                  ) : (
                    <Play className="w-8 h-8 text-black ml-1" />
                  )}
                </div>
              </button>

              {/* Fullscreen button */}
              <button
                onClick={handleFullscreen}
                className="absolute bottom-3 right-3 text-white opacity-70 hover:opacity-100"
              >
                <Maximize2 className="w-5 h-5" />
              </button>
            </div>

            {/* User Prompt */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-gray-300 font-medium">User Prompt</h3>
                <button
                  onClick={() => copyToClipboard(video.userPrompt || video.original_user_prompt || "")}
                  className="text-gray-500 hover:text-gray-300 transition-colors p-1"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
              <div className="bg-gray-800 border border-gray-700 rounded-md p-4 text-gray-300 text-sm leading-relaxed">
                {video.userPrompt || video.original_user_prompt || 'No user prompt available.'}
              </div>
            </div>

            {/* Refined Prompt */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-gray-300 font-medium">LLM Prompt</h3>
                  <p className="text-gray-500 text-xs">
                    {llmModelName && llmModelName !== 'Unknown Model' ? llmModelName : 'User Prompt'}
                  </p>
                </div>
                <button
                  onClick={() => copyToClipboard(video.refinedPrompt || 'No refined prompt available.')}
                  className="text-gray-500 hover:text-gray-300 transition-colors p-1"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
              
              <div className="bg-gray-800 border border-gray-700 rounded-md p-4">
                <div className="text-gray-300 text-sm leading-relaxed">
                  {video.llmPrompt || video.refinedPrompt || 'No refined prompt available.'}
                </div>
                {(llmModelName || (video.llmModel && video.llmModel !== 'Unknown Model')) && (
                  <div className="mt-2 text-xs text-gray-500">
                    Refined by: {llmModelName || video.llmModel}
                  </div>
                )}
                {video.llmTimestamp && (
                  <p className="text-gray-500 text-xs mt-2">{video.llmTimestamp}</p>
                )}
              </div>
            </div>

            {/* System Prompt */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-gray-300 font-medium">System Prompt</h3>
                  <p className="text-gray-500 text-xs">{video.systemPromptName || 'Google Best Practices'}</p>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => copyToClipboard(video.systemPrompt)}
                    className="text-gray-500 hover:text-gray-300 transition-colors p-1"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  {onNavigateToSystemPrompt && (
                    <button
                      onClick={() => onNavigateToSystemPrompt(video.systemPromptId)}
                      className="text-gray-500 hover:text-gray-300 transition-colors p-1"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="bg-gray-800 border border-gray-700 rounded-md p-4 text-gray-300 text-sm leading-relaxed">
                {video.systemPrompt ? (
                  <div className="whitespace-pre-wrap">{video.systemPrompt}</div>
                ) : (
                  <div className="text-gray-500 italic">System prompt content not available</div>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar - Actions and Comments */}
          <div className="w-80 bg-gray-800 flex flex-col border-l border-gray-700">
            {/* Comments & Rating Section */}
            <div className="flex-1 p-4">
              <h3 className="text-gray-400 text-sm mb-3">Comments & Rating Selector</h3>
              <div className="space-y-3">
                {/* Rating Section */}
                <div>
                  <label className="text-gray-500 text-xs mb-2 block">Rating</label>
                  <div className="flex justify-center gap-2">
                    {['😊', '😐', '☹️'].map((emoji) => (
                      <button 
                        key={emoji}
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all ${
                          localRating === emoji 
                            ? (emoji === '😊' ? 'bg-green-600/30 border-2 border-green-500' : 
                               emoji === '😐' ? 'bg-yellow-500/30 border-2 border-yellow-500' : 
                               'bg-red-600/30 border-2 border-red-500')
                            : 'bg-gray-700 hover:bg-gray-600 border border-gray-600'
                        }`}
                        onClick={() => setLocalRating(localRating === emoji ? '' : emoji)}
                        title={emoji === '😊' ? 'Excellent' : emoji === '😐' ? 'Good' : 'Poor'}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 text-center">
                    {localRating ? `Rated: ${localRating === '😊' ? 'Excellent' : localRating === '😐' ? 'Good' : 'Poor'}` : 'No rating selected'}
                  </div>
                </div>

                {/* Comments Section */}
                <div>
                  <label className="text-gray-500 text-xs mb-2 block">Comments</label>
                  <textarea
                    className="w-full h-32 bg-gray-700 border border-gray-600 rounded-md p-3 text-gray-300 text-sm resize-none focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    placeholder="Add your detailed review here... 

• Use proper spacing and line breaks
• Describe what you like or dislike
• Note any technical issues
• Suggest improvements"
                    value={localComments}
                    onChange={(e) => setLocalComments(e.target.value)}
                    style={{ 
                      whiteSpace: 'pre-wrap',
                      lineHeight: '1.4',
                      fontFamily: 'inherit'
                    }}
                  />
                  <div className="flex justify-between items-center mt-1">
                    <div className="text-xs text-gray-500">
                      {localComments.length}/500 characters
                    </div>
                    {localComments && (
                      <div className="text-xs text-green-400">
                        ✓ Auto-saved locally
                      </div>
                    )}
                  </div>
                </div>

                {/* Tags Section */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-gray-500 text-xs">Tags</label>
                    {/* <button
                      
                      className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                    >
                      Manage Tags
                    </button> */}
                  </div>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {video.tags && video.tags.length > 0 ? (
                      video.tags.map((tag, index) => (
                        <span 
                          key={index}
                          className="px-2 py-1 bg-blue-600/20 text-blue-300 text-xs rounded-full border border-blue-600/30"
                        >
                          {tag}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-gray-500 italic">No tags added yet</span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    Click "Manage Tags" to add predefined tags or create custom ones
                  </div>
                </div>

                {(video.detailed_ratings && Object.keys(video.detailed_ratings).length > 0) || (video.detailedReview && Object.keys(video.detailedReview).length > 0) ? (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-gray-500 text-xs">Detailed Review</label>
                    </div>
                    <div className="bg-gray-700/50 rounded-md p-3 max-h-40 overflow-y-auto">
                      <div className="text-xs text-gray-300 space-y-1">
                        {video.detailed_ratings && Object.keys(video.detailed_ratings).length > 0 ? (
                          <pre className="whitespace-pre-wrap">{JSON.stringify(video.detailed_ratings, null, 2)}</pre>
                        ) : (
                          video.detailedReview && (
                            <div className="space-y-1">
                              {Object.entries(video.detailedReview).map(([key, value]) => {
                                if (key === 'rating' || /^tag_/i.test(key)) return null;
                                if (typeof value === 'object' && value !== null) {
                                  return (
                                    <div key={key}>
                                      <div className="text-gray-400 capitalize font-medium">{key.replace(/([A-Z])/g, ' $1').trim()}:</div>
                                      <pre className="ml-2 whitespace-pre-wrap">{JSON.stringify(value, null, 2)}</pre>
                                    </div>
                                  );
                                }
                                return (
                                  <div key={key} className="flex justify-between">
                                    <span className="text-gray-400 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                                    <span className="text-gray-200">{String(value)}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="p-4 space-y-3 border-t border-gray-800">
              <button
                onClick={() => onSaveReview && onSaveReview({ rating: localRating, comments: localComments })}
                disabled={!localComments && !localRating}
                className={`w-full py-2.5 px-4 rounded-md font-medium text-sm transition-all duration-200 ${
                  (localComments || localRating)
                    ? 'bg-green-600 hover:bg-green-700 text-white transform hover:scale-105' 
                    : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                }`}
              >
                Save Review
              </button>
              
              {video.status === 'completed' && video.videoUrl && (
                <button
                  onClick={() => onDownload(video.id)}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium text-sm flex items-center justify-center space-x-2 transition-all duration-200 transform hover:scale-105"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Video</span>
                </button>
              )}
              
              {/* <button
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-md font-medium text-sm flex items-center justify-center space-x-2 transition-all duration-200 transform hover:scale-105"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Video</span>
              </button> */}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-900 rounded-lg p-6 max-w-md w-full mx-4 transform transition-all duration-300 scale-100">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 bg-red-900 rounded-full flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-400" />
              </div>
              <h3 className="text-lg font-medium text-white mb-2">
                Delete Video
              </h3>
              <p className="text-sm text-gray-400 mb-6">
                Are you sure you want to delete this video? This action cannot be undone.
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2 text-gray-300 bg-gray-700 rounded-md hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoDetailsModal;