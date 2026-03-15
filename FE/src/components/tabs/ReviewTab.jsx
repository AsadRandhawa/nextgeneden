import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  MoreHorizontal,
  Download,
  X,
  Play,
  Pause,
  CheckCircle,
  XCircle,
  RotateCw,
  Clock,
} from "lucide-react";
import VideoDetailsModal from "../common/VideoDetailsModal";
import VideoPreviewModal from "../common/VideoPreviewModal";
import DetailedVideoReviewModal from "../common/DetailedVideoReviewModal";
import Toast from "../common/Toast";
import * as videoService from "../../services/videoService";
import { useAuth } from "../../contexts/AuthContext";
import TagManager from "../common/TagManager";

const ReviewTab = ({
  pendingGenerations = [],
  onVideoGenerationCompleted,
  onVideoGenerationFailed,
  onVideoGenerationProgressUpdate,
  setActiveTab,
}) => {
  const { user } = useAuth();
  const [videos, setVideos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info", isVisible: false });
  const [inlineError, setInlineError] = useState(null);
  const [openDropdowns, setOpenDropdowns] = useState(new Set());
  const [openRatingMenus, setOpenRatingMenus] = useState(new Set());
  const [downloadingBatch, setDownloadingBatch] = useState(null);
  const [ratingSavingIds, setRatingSavingIds] = useState(new Set());
  const [showTagManager, setShowTagManager] = useState(false);
  const [selectedVideoForTags, setSelectedVideoForTags] = useState(null);
  const [showDetailedReview, setShowDetailedReview] = useState(false);
  const [selectedVideoForReview, setSelectedVideoForReview] = useState(null);
  const [allTags, setAllTags] = useState([]);
  const [filteredTags, setFilteredTags] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showOnlyFlagged, setShowOnlyFlagged] = useState(false);
  const [recentPrompts, setRecentPrompts] = useState([]);
  const [batchLoadingProgress, setBatchLoadingProgress] = useState({
    isLoading: false,
    currentBatch: 0,
    totalLoaded: 0,
    hasMore: true,
    hasError: false,
    errorMessage: "",
  });

  const [retryCount, setRetryCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [focusedVideoId, setFocusedVideoId] = useState(null);
  const [videoLoadingStates, setVideoLoadingStates] = useState({});

  const videoRefs = useRef({});
  const cardRefs = useRef({});
  const progressIntervalRef = useRef(null);
  const batchAbortController = useRef(null);
  const isInitialMount = useRef(true);

  // --- Utility Functions ---
  const convertTagsToArray = (tags) => {
    if (!tags) return [];
    if (Array.isArray(tags)) return tags;
    if (typeof tags === "object") {
      return Object.entries(tags)
        .filter(([key]) => key !== "rating")
        .map(([_, v]) => (typeof v === "string" ? v : JSON.stringify(v)))
        .filter((v) => v.trim() !== "");
    }
    return [];
  };

  const isSpacesUrl = (url) => !!url && url.includes('digitaloceanspaces.com');
  const isCloudFrontUrl = (url) => !!url && url.includes('cloudfront.net');

  const pickSpacesUrl = (video) => {
    if (!video) return null;
    const url = video.videoUrl || video.video_url || video.metadata?.outputs?.[0];
    return url || null;
  };

  const processVideoBatch = (generations) => {
    return generations.flatMap((gen) => {
      if (!gen.generated_videos) return [];
      return gen.generated_videos.map((video, index) => ({
        id: `${gen.id}-${index}`,
        videoUrl: pickSpacesUrl(video),
        thumbnail: (video.videoUrl || video.video_url) ? `${video.videoUrl || video.video_url}#t=0.1` : "",
        userPrompt: gen.original_user_prompt || gen.user_prompt,
        tags: convertTagsToArray(video.tags),
        rating: video.rating || "",
        comments: video.comments || video.detailed_comment || "",
        status: video.status === "completed" ? "completed" : video.status || "completed",
        progress: 100,
        batchId: String(gen.id),
        dateTime: new Date(gen.created_at).toLocaleString(),
        videoModel: gen.video_model,
        isPending: false
      }));
    });
  };

  // --- Core Effects (Fixed Loops) ---

  // 1. Initial Load (Only triggers on user change, retry, or manual refresh)
  useEffect(() => {
    let isMounted = true;
    const loadVideos = async () => {
      try {
        setIsLoading(true);
        const response = await videoService.getUserGenerations(500, 0);
        if (isMounted && response.success) {
          const processed = processVideoBatch(response.generations);
          setVideos(processed);
          setBatchLoadingProgress(prev => ({ 
            ...prev, 
            totalLoaded: processed.length, 
            hasMore: response.hasMore || false, 
            isLoading: false 
          }));
        }
      } catch (error) {
        console.error("Load error:", error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    loadVideos();
    return () => { isMounted = false; };
  }, [user, retryCount, refreshKey]);

  // 2. Handle Pending Generations (Deduplicated logic)
  useEffect(() => {
    if (pendingGenerations.length === 0) {
      setVideos(prev => prev.filter(v => !v.isPending));
      return;
    }

    const pendingMapped = pendingGenerations.map(gen => ({
      id: `pending-${gen.id}`,
      userPrompt: gen.userPrompt || "Generating...",
      status: "generating",
      progress: gen.progress || 0,
      isPending: true,
      batchId: gen.id,
      videoModel: gen.videoModel,
      loading: true
    }));

    setVideos(prev => {
      const nonPending = prev.filter(v => !v.isPending);
      return [...pendingMapped, ...nonPending];
    });
  }, [pendingGenerations]);

  // 3. Filter Logic (Using useMemo to prevent re-render loops)
  const filteredVideos = useMemo(() => {
    let result = [...videos];
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      result = result.filter(v => v.userPrompt?.toLowerCase().includes(s));
    }
    return result.sort((a, b) => (a.isPending === b.isPending ? 0 : a.isPending ? -1 : 1));
  }, [videos, searchTerm]);

  // --- Handlers ---
  const handleDownload = async (videoId) => {
    setToast({ message: "Starting download...", type: "info", isVisible: true });
    try {
      const res = await videoService.downloadVideo(videoId);
      if (res.success) window.open(res.downloadUrl, '_blank');
    } catch (e) {
      setToast({ message: "Download failed", type: "error", isVisible: true });
    }
  };

  const handleSelectRating = async (videoId, rating) => {
    setRatingSavingIds(prev => new Set(prev).add(videoId));
    try {
      const genId = videoId.split("-")[0];
      await videoService.updateGeneration(genId, null, null, rating);
      setVideos(prev => prev.map(v => v.id === videoId ? { ...v, rating } : v));
      setToast({ message: "Rating saved", type: "success", isVisible: true });
    } finally {
      setRatingSavingIds(prev => {
        const next = new Set(prev);
        next.delete(videoId);
        return next;
      });
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* Simple Header */}
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-bold">Video Review Lab</h2>
          <button 
             onClick={() => setRefreshKey(k => k + 1)}
             className="p-2 hover:bg-gray-800 rounded-full transition-colors"
          >
            <RotateCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Video Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => (
            <div 
              key={video.id} 
              className={`bg-[#1a1a1a] rounded-xl overflow-hidden border transition-all ${
                video.isPending ? 'border-blue-500/50' : 'border-gray-800'
              }`}
            >
              {/* Media Area */}
              <div className="aspect-video bg-black relative flex items-center justify-center">
                {video.isPending ? (
                  <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <span className="text-blue-400 font-bold">{Math.round(video.progress)}%</span>
                  </div>
                ) : (
                  <video 
                    src={video.videoUrl} 
                    className="w-full h-full object-cover" 
                    controls 
                    poster={video.thumbnail}
                  />
                )}
              </div>

              {/* Info Area */}
              <div className="p-4">
                <p className="text-sm text-gray-300 line-clamp-2 mb-3">{video.userPrompt}</p>
                
                <div className="flex items-center justify-between mt-auto">
                  <div className="flex gap-2">
                    {["😊", "😐", "☹️"].map(emoji => (
                      <button
                        key={emoji}
                        disabled={ratingSavingIds.has(video.id)}
                        onClick={() => handleSelectRating(video.id, emoji)}
                        className={`text-xl p-1 rounded-full transition-transform hover:scale-125 ${
                          video.rating === emoji ? "bg-white/10" : "grayscale opacity-50"
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => handleDownload(video.id)} className="text-gray-400 hover:text-white">
                    <Download className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-20">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-400">Fetching videos from database...</p>
          </div>
        )}
        {/* Empty State */}
        {!isLoading && filteredVideos.length === 0 && (
          <div className="text-center py-20 border-2 border-dashed border-gray-800 rounded-2xl">
            <Clock className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400">No videos found. Start generating in the Video tab!</p>
          </div>
        )}

        <Toast 
          isVisible={toast.isVisible} 
          message={toast.message} 
          type={toast.type} 
          onClose={() => setToast(t => ({...t, isVisible: false}))} 
        />
      </div>
    </div>
  );
};

export default ReviewTab;