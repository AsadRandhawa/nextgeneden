import React, { useState, useRef, useEffect } from 'react';
import { X, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';

const VideoPreviewModal = ({ video, isOpen, onClose, onRate, onComment, onPrev, onNext, llmModelName }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [selectedRating, setSelectedRating] = useState(null);
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [mediaEntering, setMediaEntering] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Start with animation state false for smooth opening
      setIsAnimating(false);
      // Focus container to capture keyboard events within modal
      setTimeout(() => {
        if (containerRef.current && typeof containerRef.current.focus === 'function') {
          containerRef.current.focus();
        }
      }, 0);
      
      // Load existing rating from video data
      if (video?.rating) {
        // Convert emoji rating to our internal format
        const ratingMap = {
          '😊': 'happy',
          '😐': 'neutral', 
          '☹️': 'sad',
          '😞': 'sad'
        };
        const mappedRating = ratingMap[video.rating] || null;
        setSelectedRating(mappedRating);
      } else {
        setSelectedRating(null);
      }
    } else {
      // Only set animating to true when closing
      setIsAnimating(true);
    }
  }, [isOpen, video]);

  // Trigger a subtle enter animation whenever the active video changes
  useEffect(() => {
    if (!isOpen || !video) return;
    setMediaEntering(true);
    const t = setTimeout(() => setMediaEntering(false), 20); // kick off transition to visible
    return () => clearTimeout(t);
  }, [isOpen, video?.id]);

  // Handle escape key to close modal
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape' && isOpen) {
        handleClose();
      }
      if (event.key === 'ArrowLeft' && isOpen && onPrev) {
        event.preventDefault();
        event.stopPropagation();
        onPrev();
      }
      if (event.key === 'ArrowRight' && isOpen && onNext) {
        event.preventDefault();
        event.stopPropagation();
        onNext();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen]);

  // Pause video when modal closes
  useEffect(() => {
    if (!isOpen && videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, [isOpen]);

  if (!isOpen || !video) return null;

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

  const handleClose = () => {
    setIsAnimating(true);
    setTimeout(() => {
      onClose();
      setIsAnimating(false);
    }, 200);
  };

  const handleRating = (rating) => {
    setSelectedRating(rating);
    if (onRate) {
      onRate(video, rating);
    }
  };

  const handleComment = () => {
    if (onComment) {
      onComment(video);
    }
  };

  const handleKeyDown = (e) => {
    const key = e.key || e.code || '';
    if (key === 'ArrowLeft' && onPrev) {
      e.preventDefault();
      e.stopPropagation();
      onPrev();
      return;
    }
    if (key === 'ArrowRight' && onNext) {
      e.preventDefault();
      e.stopPropagation();
      onNext();
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      // Prevent page scroll from up/down too
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className={`fixed inset-0 bg-black bg-opacity-90 z-50 p-2 sm:p-4 transition-all duration-300 ${
      isAnimating ? 'opacity-0' : 'opacity-100'
    }`}
    >
      <div className={`bg-gray-900 text-white rounded-xl shadow-2xl max-w-7xl w-full max-h-[95vh] h-auto overflow-auto mx-auto transform transition-all duration-300 ${
        isAnimating ? 'scale-95 opacity-0 translate-y-4' : 'scale-100 opacity-100 translate-y-0'
      }`}>
        {/* Header with video info */}
        <div className="flex items-start justify-between p-4 border-b border-gray-700 flex-shrink-0">
          <div className="flex items-start gap-4 flex-1 min-w-0">
            {/* Reference images thumbnails */}
            {video.referenceImages && video.referenceImages.length > 0 && (
              <div className="flex -space-x-2 flex-shrink-0">
                {video.referenceImages.slice(0, 3).map((img, idx) => (
                  <img 
                    key={idx} 
                    src={img.url} 
                    alt="ref" 
                    className="w-12 h-12 rounded-md border border-gray-800 object-cover" 
                  />
                ))}
              </div>
            )}
            
            {/* Video information */}
            <div className="flex-1 min-w-0 space-y-2">
              {/* User Prompt */}
              {video.userPrompt && (
                <div>
                  <div className="text-xs text-gray-400 mb-1">User Prompt:</div>
                  <div className="text-sm text-gray-200 line-clamp-2">
                    {video.userPrompt}
                  </div>
                </div>
              )}
              
              {/* LLM Prompt */}
              {video.llmPrompt && video.llmPrompt !== video.userPrompt && (
                <div>
                  <div className="text-xs text-gray-400 mb-1">LLM Prompt:</div>
                  <div className="text-sm text-gray-200 line-clamp-2">
                    {video.llmPrompt}
                  </div>
                </div>
              )}
              
              {/* Model Information */}
              <div className="flex items-center gap-4 text-xs text-gray-400">
                <span>Model: {llmModelName || video.llmModel || video.refinedModel || 'Unknown Model'}</span>
                {video.videoModel && (
                  <span>Video: {video.videoModel}</span>
                )}
              </div>
            </div>
          </div>
          
          {/* Close button */}
          <button
            onClick={handleClose}
            className="text-white text-lg bg-black bg-opacity-50 rounded-full w-8 h-8 flex items-center justify-center hover:bg-opacity-70 transition-all duration-200 ml-4 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video Player (preserve original aspect ratio) */}
        <div className="relative w-full bg-black flex items-center justify-center" style={{ minHeight: '300px' }}>
          <div
            className={`transition-all duration-300 ease-out flex items-center justify-center w-full ${
              mediaEntering ? 'opacity-0 translate-y-1' : 'opacity-100 translate-y-0'
            }`}
          >
          {video.videoUrl ? (
            <video
              ref={videoRef}
              src={video.videoUrl}
              className="max-w-full max-h-[75vh] object-contain block mx-auto"
              onPlay={handleVideoPlay}
              onPause={handleVideoPause}
              controls
              muted
              loop
              preload="metadata"
            />
          ) : video.thumbnail ? (
            <img 
              src={video.thumbnail} 
              alt={`Video ${video.id}`}
              className="max-w-full max-h-[75vh] object-contain block mx-auto"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-600">
              <div className="text-center">
                <svg className="w-12 h-12 mx-auto mb-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <p className="text-xs text-gray-400">No Preview</p>
              </div>
            </div>
          )}
          </div>

          {/* Prev/Next navigation */}
          {onPrev && (
            <button
              onClick={onPrev}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-2"
              title="Previous"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          {onNext && (
            <button
              onClick={onNext}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-2"
              title="Next"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>

        {/* Bottom interaction bar */}
        <div className="flex items-center justify-center p-4 border-t border-gray-700 flex-shrink-0 min-h-[60px]">
          {/* Centered - Rating buttons */}
          <div className="flex items-center gap-3">
            <button 
              onClick={() => handleRating('happy')}
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                selectedRating === 'happy' 
                  ? 'bg-green-500 border-green-400 shadow-lg scale-110' 
                  : 'border-white border-opacity-30 hover:bg-white hover:bg-opacity-10 hover:scale-105'
              }`}
            >
              <span className={`text-xs sm:text-base ${selectedRating === 'happy' ? 'drop-shadow-sm' : ''}`}>😊</span>
            </button>
            <button 
              onClick={() => handleRating('neutral')}
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                selectedRating === 'neutral' 
                  ? 'bg-yellow-500 border-yellow-400 shadow-lg scale-110' 
                  : 'border-white border-opacity-30 hover:bg-white hover:bg-opacity-10 hover:scale-105'
              }`}
            >
              <span className={`text-xs sm:text-base ${selectedRating === 'neutral' ? 'drop-shadow-sm' : ''}`}>😐</span>
            </button>
            <button 
              onClick={() => handleRating('sad')}
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                selectedRating === 'sad' 
                  ? 'bg-red-500 border-red-400 shadow-lg scale-110' 
                  : 'border-white border-opacity-30 hover:bg-white hover:bg-opacity-10 hover:scale-105'
              }`}
            >
              <span className={`text-xs sm:text-base ${selectedRating === 'sad' ? 'drop-shadow-sm' : ''}`}>☹️</span>
            </button>
          </div>
          
          {/* Right side - Comment button */}
          <button 
            onClick={handleComment}
            className="w-8 h-8 ml-8 rounded-full border border-white border-opacity-30 flex items-center justify-center hover:bg-white hover:bg-opacity-10 transition-all duration-200"
          >
            <span className="text-base">💬</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default VideoPreviewModal;
