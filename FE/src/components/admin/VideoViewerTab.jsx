import React, { useState, useEffect, useRef } from "react";
import {
  Play,
  Download,
  Search,
  Calendar,
  User,
  ChevronDown,
  Flag,
  Filter,
  X,
} from "lucide-react";
import Toast from "../common/Toast";
import * as videoService from "../../services/videoService";
import { useAuth } from "../../contexts/AuthContext";
import VideoDetailsModal from "../common/VideoDetailsModal";
import AdminVideoReviewModal from "./AdminVideoReviewModal";

// helper to ensure only DigitalOcean Spaces URLs are used
const SPACES_HOST_HINTS = ['digitaloceanspaces.com'];
const isSpacesUrl = (url) => !!url && SPACES_HOST_HINTS.some((h) => String(url).toLowerCase().includes(h));
const normalizeSpacesUrl = (url) => {
  try {
    if (!isSpacesUrl(url)) return url;
    const u = new URL(url);
    // Collapse duplicated bucket prefix: bucket.bucket.region.digitaloceanspaces.com -> bucket.region.digitaloceanspaces.com
    const m = u.hostname.match(/^([^.]+)\.\1\.(.+)$/);
    if (m) {
      u.hostname = `${m[1]}.${m[2]}`;
    }
    return u.toString();
  } catch (_) {
    return url;
  }
};
const pickSpacesUrl = (video) => {
  if (!video) return null;
  if (isSpacesUrl(video.videoUrl)) return normalizeSpacesUrl(video.videoUrl);
  const m = video.metadata || {};
  const out = Array.isArray(m.outputs) ? m.outputs[0] : null;
  return isSpacesUrl(out) ? normalizeSpacesUrl(out) : null;
};

const VideoViewerTab = () => {
  const { user } = useAuth();
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [showInlineModal, setShowInlineModal] = useState(false);
  const [showAdminReviewModal, setShowAdminReviewModal] = useState(false);
  const [videos, setVideos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [toast, setToast] = useState({
    message: "",
    type: "info",
    isVisible: false,
  });
  const [filters, setFilters] = useState({
    search: "",
    rating: "",
    author: "",
    systemPrompt: "",
    videoModel: "",
    llmModel: "",
    dateRange: "",
  });
  const [showFilters, setShowFilters] = useState({
    author: false,
    systemPrompt: false,
    videoModel: false,
    llmModel: false,
  });
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Batch loading state
  const [batchLoadingProgress, setBatchLoadingProgress] = useState({
    isLoading: false,
    currentBatch: 0,
    totalLoaded: 0,
    hasMore: true,
    hasError: false,
    errorMessage: "",
    totalCount: 0,
  });

  // Filter options - will be populated from API data
  const [filterOptions, setFilterOptions] = useState({
    authors: [],
    systemPrompts: [],
    videoModels: [],
    llmModels: [],
  });
  const [isFilterLoading, setIsFilterLoading] = useState(true);

  // Refs for dropdown positioning
  const filterRefs = useRef({});

  // Load filters and videos independently on mount
  useEffect(() => {
    loadFilterData();
    loadInitialVideos();
  }, []);

  // Sync filter dropdown options when videos list changes
  useEffect(() => {
    if (videos && videos.length > 0) {
      updateFilterOptions(videos);
    }
  }, [videos]);

  // Load initial videos using batch processing
  const loadInitialVideos = async () => {
    try {
      setIsLoading(true);
      setBatchLoadingProgress({
        isLoading: true,
        currentBatch: 0,
        totalLoaded: 0,
        hasMore: true,
        hasError: false,
        errorMessage: "",
        totalCount: 0,
      });

      // Filters load independently via loadFilterData()

      // Use sequential batch processing for admin video generations (one batch at a time)
      const response = await videoService.getAdminVideoGenerationsSequential({
        batchSize: 5, // Small batches for faster loading
        delayBetweenBatches: 500, // Delay between batches to prevent DB overload
        maxRetries: 2, // Reduced retries for speed
        onProgress: (progress) => {
          setBatchLoadingProgress({
            isLoading: true,
            currentBatch: progress.batchNumber,
            totalLoaded: progress.totalLoaded,
            hasMore: progress.hasMore,
            totalCount: progress.totalCount || 0,
          });

          // Update videos incrementally as batches complete with strong de-duplication
          if (progress.currentBatch && progress.currentBatch.length > 0) {
            const newApiVideos = processVideoGenerations(progress.currentBatch);
            setVideos((prev) => {
              const getKey = (v) =>
                v.videoUrl ||
                `${v.originalGen?.id || v.batchId}-${v.promptIndex}`;
              const existingKeys = new Set(prev.map(getKey));
              const newVideos = newApiVideos.filter(
                (v) => !existingKeys.has(getKey(v))
              );
              const merged = [...prev, ...newVideos];
              updateFilterOptions(merged);
              return merged;
            });
          }
        },
        onError: (error) => {
          console.error("Batch loading error:", error);
          setBatchLoadingProgress((prev) => ({
            ...prev,
            hasError: true,
            errorMessage: `Batch ${error.batchNumber} failed: ${error.error}`,
          }));
          setToast({
            message: `Batch ${error.batchNumber} failed: ${error.error}`,
            type: "warning",
            isVisible: true,
          });
        },
      });

      if (response.success && response.generations) {
        // Videos are already added incrementally via onProgress
        // Just update the final state
        setBatchLoadingProgress((prev) => ({
          ...prev,
          isLoading: false,
          totalCount: response.totalLoaded || response.generations.length,
          hasMore: false, // All data loaded
        }));

        const processed = processVideoGenerations(response.generations);
        updateFilterOptions(processed);
      }
    } catch (error) {
      console.error("Error loading initial videos:", error);
      handleLoadError(error);
    } finally {
      setIsLoading(false);
      if (!batchLoadingProgress.hasError) {
        setBatchLoadingProgress((prev) => ({
          ...prev,
          isLoading: false,
        }));
      }
    }
  };

  // Load filter data (users, system prompts, LLMs) independently
  const loadFilterData = async () => {
    try {
      setIsFilterLoading(true);

      // Fetch in parallel
      const [usersResponse, promptsResponse, llmResponse] = await Promise.all([
        videoService.getAllUsers().catch((e) => ({ success: false, error: e?.message })),
        videoService.getSystemPrompts().catch((e) => ({ success: false, error: e?.message })),
        videoService.getLLMModels().catch((e) => ({ success: false, models: {} })),
      ]);

      if (usersResponse?.success) {
        const allUsers = usersResponse.users || [];
        setFilterOptions((prev) => ({
          ...prev,
          authors: allUsers
            .map((u) => generateFriendlyName(u))
            .filter(Boolean),
        }));
      }

      if (promptsResponse?.success && Array.isArray(promptsResponse.prompts)) {
        const promptNames = promptsResponse.prompts
          .map((p) => (p?.name || "").trim())
          .filter(Boolean);
        setFilterOptions((prev) => ({
          ...prev,
          systemPrompts: [...new Set([...(prev.systemPrompts || []), ...promptNames])],
        }));
      }

      const modelsObj = llmResponse?.models || {};
      const llmModelNames = Object.values(modelsObj)
        .map((m) => (m?.name || "").trim())
        .filter(Boolean);
      if (llmModelNames.length > 0) {
        setFilterOptions((prev) => ({
          ...prev,
          llmModels: [...new Set([...(prev.llmModels || []), ...llmModelNames])],
        }));
      }
    } catch (err) {
      console.warn("Failed to load filter data:", err);
    } finally {
      setIsFilterLoading(false);
    }
  };

  // Process video generations into frontend format
  const processVideoGenerations = (generations) => {
    const processedVideos = [];
    const seenVideoUrls = new Set();

    return generations.flatMap((gen) => {
      // Debug log for user data
      if (gen.user_id) {
      }
      if (!gen.generated_videos || gen.generated_videos.length === 0) {
        return [];
      }
      const safeBatchId = String(
        gen.id || `gen_${Date.now()}_${Math.random()}`
      );

      if (gen.generated_videos && gen.generated_videos.length > 0) {
        return gen.generated_videos
          .map((video, index) => {
            // Skip videos without valid video URLs (these are likely prompt refinements, not actual video generations)
            if (!video.videoUrl || video.videoUrl.trim() === "") {
              return null;
            }

            // Check for duplicate video URLs
            if (video.videoUrl && seenVideoUrls.has(video.videoUrl)) {
              console.warn(
                "Duplicate video URL detected:",
                video.videoUrl,
                "for generation:",
                gen.id,
                "with prompt:",
                gen.user_prompt?.substring(0, 50)
              );
              return null; // Skip this video
            }

            if (video.videoUrl) {
              seenVideoUrls.add(video.videoUrl);
            }

            // Create a unique ID that includes generation ID, video index, and timestamp
            const uniqueId = `${
              gen.id || "unknown"
            }-${index}-${Date.now()}-${Math.random()
              .toString(36)
              .substr(2, 9)}`;

            // Normalize tags: backend may return JSON string or object
            let rawTags = gen.tags;
            let tagsObj = null;
            if (rawTags) {
              if (typeof rawTags === 'string') {
                try { tagsObj = JSON.parse(rawTags); } catch (_) { tagsObj = null; }
              } else if (typeof rawTags === 'object') {
                tagsObj = rawTags;
              }
            }

            // Extract rating from individual video object ONLY (per-video rating)
            // Don't fallback to generation-level data to avoid showing same rating on all videos
            const extractedRating = video.rating || "";
            
            // Extract comments from individual video object ONLY (per-video comments)
            // Don't fallback to generation-level data to avoid showing same comments on all videos
            let extractedComments = "";
            
            // Check for per-video comments only - check multiple possible field names
            if (video.comments) {
              extractedComments = video.comments;
            } else if (video.detailed_comment) {
              extractedComments = video.detailed_comment;
            } else if (video.comment) {
              extractedComments = video.comment;
            } else if (video.detailedComment) {
              extractedComments = video.detailedComment;
            }
            
            const extractedDetailedRatings = video.detailed_ratings || video.detailedRatings || null;
            const extractedTagArray = (() => {
              if (video.tags && Array.isArray(video.tags)) {
                return video.tags.filter(tag => typeof tag === 'string' && tag.trim());
              }
              
              if (video.tags && typeof video.tags === 'object') {
                const out = [];
                Object.entries(video.tags).forEach(([k, v]) => {
                  if (k === 'rating' || k === 'ratingEmoji' || k === 'detailed_ratings' || k === 'detailed_comment' || k === 'comment') return;
                  if (typeof v === 'string' && v.trim()) out.push(v);
                  else if (v && typeof v === 'object') {
                    Object.values(v).forEach((sv) => { if (typeof sv === 'string' && sv.trim()) out.push(sv); });
                  }
                });
                return out;
              }
              
              return [];
            })();

            const base = {
              id: uniqueId,
              thumbnail: video.videoUrl
                ? `${video.videoUrl}#t=0.1`
                : "https://images.unsplash.com/photo-1577563908411-5077b6dc7624?w=400&h=300&fit=crop",
              title: video.promptText || gen.user_prompt || "Untitled Video",
              // Use the refined prompt from the specific video if available
              refinedPrompt: video.refinedPrompt || 
                           video.prompt_text || 
                           (gen.refined_prompts && gen.refined_prompts[video.prompt_index]) ||
                           (gen.refined_prompts && Object.values(gen.refined_prompts)[0]?.refinedPrompt) ||
                           null,
              userPrompt: gen.original_user_prompt || gen.user_prompt || null,
              original_user_prompt: gen.original_user_prompt || null,
              llmPrompt: video.prompt_text || 
                        (gen.refined_prompts && gen.refined_prompts[video.prompt_index]) ||
                        (gen.refined_prompts && Object.values(gen.refined_prompts)[0]?.refinedPrompt) ||
                        null,
              timestamp: gen.created_at
                ? new Date(gen.created_at).toLocaleString()
                : new Date().toLocaleString(),
              date: gen.created_at
                ? gen.created_at.split("T")[0]
                : new Date().toISOString().split("T")[0],
              author:
                gen.user_name ||
                gen.user_author ||
                gen.user_username ||
                gen.user_full_name ||
                gen.user_first_name ||
                (gen.user_id ? `User_${gen.user_id}` : "Unknown"),
              systemPrompt: gen.system_prompt_name || gen.system_prompt || "",
              systemPromptName: gen.system_prompt_name || "",
              videoModel: gen.video_model || "Unknown Model",
              llmModel:
                Array.isArray(gen.selected_llms) && gen.selected_llms.length > 0
                  ? gen.selected_llms.join(", ")
                  : (gen.recent_llm_model_name || gen.llm_model || "Unknown LLM"),
              // Expose LLM selection and refined prompts for modal display
              selected_llms: (() => {
                const arr = Array.isArray(gen.selected_llms) ? gen.selected_llms : [];
                const extra = gen.recent_llm_model_name ? [String(gen.recent_llm_model_name)] : [];
                return [...new Set([...arr, ...extra].map((s) => String(s || '').trim()).filter(Boolean))];
              })(),
              refined_prompts: gen.refined_prompts || null,
              comment: extractedComments,
              rating: extractedRating,
              detailedRatings: extractedDetailedRatings,
              detailed_ratings: video.detailed_ratings || video.detailedRatings || null,
              detailedComment: extractedComments,
              tags: extractedTagArray,
              flagged: video.flagged || false,
              status: video.status || "completed",
              batchId: safeBatchId,
              videoUrl: pickSpacesUrl(video),
              promptIndex: video.promptIndex || index,
              totalPrompts: gen.generated_videos.length,
              // Store original generation data for debugging
              originalGen: gen,
              // Add debug info to help identify duplicates
              debugInfo: {
                generationId: gen.id,
                videoIndex: index,
                videoUrl: pickSpacesUrl(video),
                promptText: video.promptText,
                userPrompt: gen.user_prompt,
                refinedPrompt: video.refinedPrompt || video.prompt_text,
                comments: extractedComments,
              },
            };
            // Keep the rating as-is from the database - don't normalize away valid ratings
            // The rating should match exactly what the user selected in ReviewTab
            return base;
          })
          .filter((video) => video !== null); // Remove null entries (duplicates)
      }
    });
  };

  // Update filter options from video data
  const updateFilterOptions = (videoData) => {
    // Get unique values from video data
    const systemPromptsFromVideos = [
      ...new Set(
        videoData
          .map((v) => (v.systemPromptName || v.systemPrompt || "").trim())
      ),
    ].filter(Boolean);
    const videoModels = [
      ...new Set(videoData.map((v) => (v.videoModel || "").trim())),
    ].filter(Boolean);
    const llmModelsFromVideos = [
      ...new Set(
        [
          // From display string (comma-joined)
          ...videoData.flatMap((v) =>
            (v.llmModel || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          ),
          // From selected_llms array
          ...videoData.flatMap((v) =>
            Array.isArray(v.selected_llms) ? v.selected_llms.map((m) => String(m || '').trim()).filter(Boolean) : []
          ),
        ]
      ),
    ].filter(Boolean);

    // Keep existing authors (from all users) and add any new ones from video data
    const existingAuthors = filterOptions.authors || [];
    const videoAuthors = [
      ...new Set(videoData.map((v) => (v.author || "").trim())),
    ].filter(Boolean);
    const allAuthors = [...new Set([...existingAuthors, ...videoAuthors])];

    setFilterOptions((prev) => ({
      ...prev,
      authors: allAuthors,
      systemPrompts: [...new Set([...(prev.systemPrompts || []), ...systemPromptsFromVideos])],
      videoModels,
      llmModels: [...new Set([...(prev.llmModels || []), ...llmModelsFromVideos])],
    }));
  };

  // Handle loading errors
  const handleLoadError = (error) => {
    setVideos([]);

    let errorMessage = "Failed to load videos. Please try again.";
    if (error.message.includes("timeout")) {
      errorMessage = "Request timeout - try refreshing or reducing filters.";
    } else if (error.message.includes("connection")) {
      errorMessage = "Database connection issue - please try again later.";
    }

    setToast({
      message: errorMessage,
      type: "error",
      isVisible: true,
    });
  };

  // Manual retry function
  const handleRetry = () => {
    setBatchLoadingProgress((prev) => ({
      ...prev,
      hasError: false,
      errorMessage: "",
    }));
    loadInitialVideos();
  };

  // Load more videos function for faster loading
  const loadMoreVideos = async () => {
    try {
      setBatchLoadingProgress((prev) => ({
        ...prev,
        isLoading: true,
        hasError: false,
        errorMessage: "",
      }));

      // Load additional videos with sequential processing to prevent DB overload
      const response = await videoService.getAdminVideoGenerationsSequential({
        batchSize: 3, // Very small batches for immediate display
        delayBetweenBatches: 300, // Minimal delay but sequential
        maxRetries: 1, // Single retry for speed
        onProgress: (progress) => {
          setBatchLoadingProgress({
            isLoading: true,
            currentBatch: progress.batchNumber,
            totalLoaded: progress.totalLoaded,
            hasMore: progress.hasMore,
            totalCount: progress.totalCount || 0,
          });

          // Update videos immediately as they arrive
          if (progress.currentBatch && progress.currentBatch.length > 0) {
            const newApiVideos = processVideoGenerations(progress.currentBatch);
            setVideos((prev) => {
              const getKey = (v) =>
                v.videoUrl ||
                `${v.originalGen?.id || v.batchId}-${v.promptIndex}`;
              const existingKeys = new Set(prev.map(getKey));
              const newVideos = newApiVideos.filter(
                (v) => !existingKeys.has(getKey(v))
              );
              const updatedVideos = [...prev, ...newVideos];
              updateFilterOptions(updatedVideos);
              return updatedVideos;
            });
          }
        },
        onError: (error) => {
          console.error("Load more error:", error);
          setBatchLoadingProgress((prev) => ({
            ...prev,
            hasError: true,
            errorMessage: `Failed to load more: ${error.error}`,
          }));
        },
      });

      if (response.success && response.generations) {
        const apiVideos = processVideoGenerations(response.generations);
        setVideos((prev) => {
          const getKey = (v) =>
            v.videoUrl || `${v.originalGen?.id || v.batchId}-${v.promptIndex}`;
          const existingKeys = new Set(prev.map(getKey));
          const newVideos = apiVideos.filter(
            (v) => !existingKeys.has(getKey(v))
          );
          const updated = [...prev, ...newVideos];
          updateFilterOptions(updated);
          return updated;
        });
      }
    } catch (error) {
      console.error("Error loading more videos:", error);
      setToast({
        message: "Failed to load more videos",
        type: "error",
        isVisible: true,
      });
    } finally {
      setBatchLoadingProgress((prev) => ({
        ...prev,
        isLoading: false,
      }));
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      Object.keys(showFilters).forEach((filterType) => {
        if (
          showFilters[filterType] &&
          filterRefs.current[filterType] &&
          !filterRefs.current[filterType].contains(event.target)
        ) {
          setShowFilters((prev) => ({ ...prev, [filterType]: false }));
        }
      });
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showFilters]);

  // Filter videos based on current filters
  const filteredVideos = videos.filter((video) => {
    const norm = (v) => (v ?? "").toString().trim().toLowerCase();
    const includes = (hay, needle) => norm(hay).includes(norm(needle));
    const normalizeRating = (r) => {
      if (!r) return "";
      const s = r.toString().trim();
      if (["😊", "😄", "😀", "😃", "😁"].includes(s)) return "good";
      if (["😐"].includes(s)) return "neutral";
      if (["☹️", "😞"].includes(s)) return "bad";
      const l = s.toLowerCase();
      if (l.includes("good")) return "good";
      if (l.includes("neutral")) return "neutral";
      if (l.includes("bad")) return "bad";
      return l;
    };

    // Free-text search across important fields
    if (filters.search) {
      const q = norm(filters.search);
      const hay = [
        video.title,
        video.userPrompt,
        video.llmPrompt,
        video.author,
        video.systemPrompt,
        video.videoModel,
        video.llmModel,
      ]
        .map((v) => norm(v))
        .join(" ");
      if (!hay.includes(q)) return false;
    }

    // Rating filter: support emoji and labels
    if (filters.rating) {
      const want = normalizeRating(filters.rating);
      const have = normalizeRating(video.rating);
      if (want && want !== have) return false;
    }

    // Author filter (case-insensitive, trimmed)
    if (filters.author) {
      if (norm(video.author) !== norm(filters.author)) return false;
    }

    // System prompt and video model: robust substring match (case-insensitive)
    if (filters.systemPrompt) {
      const sp = video.systemPromptName || video.systemPrompt || "";
      if (!includes(sp, filters.systemPrompt)) return false;
    }
    if (filters.videoModel) {
      if (!includes(video.videoModel, filters.videoModel)) return false;
    }

    // LLM model: allow substring match to account for variants
    if (filters.llmModel) {
      const matchesString = includes(video.llmModel, filters.llmModel);
      const matchesArray = Array.isArray(video.selected_llms)
        ? video.selected_llms.some((m) => includes(m, filters.llmModel))
        : false;
      if (!matchesString && !matchesArray) return false;
    }
    // Date range filter (inclusive) using video.timestamp if available
    if (
      (filters.dateRange?.start || filters.dateRange?.end) &&
      video.timestamp
    ) {
      const videoDate = new Date(video.timestamp);
      if (
        filters.dateRange?.start &&
        videoDate < new Date(filters.dateRange.start)
      )
        return false;
      if (filters.dateRange?.end) {
        const endDate = new Date(filters.dateRange.end);
        endDate.setHours(23, 59, 59, 999);
        if (videoDate > endDate) return false;
      }
    }
    return true;
  });

  // Group videos by user prompt (description separator)
  const groupedVideos = filteredVideos.reduce((groups, video) => {
    // Use the original user prompt as the grouping key to show actual user input
    // Include generation ID to ensure videos from different generations are not grouped together
    const promptKey =
      video.originalGen?.original_user_prompt || video.original_user_prompt || video.title || "Untitled Video";
    const generationId =
      video.originalGen?.id || video.batchId?.split("-")[0] || "unknown";
    const groupKey = `${promptKey}__${generationId}`;

    if (!groups[groupKey]) {
      groups[groupKey] = [];
    }
    groups[groupKey].push(video);
    return groups;
  }, {});

  const clearAllFilters = () => {
    setFilters({
      search: "",
      rating: "",
      author: "",
      systemPrompt: "",
      videoModel: "",
      llmModel: "",
      dateRange: "",
    });
  };

  const handleFilterChange = (filterType, value) => {
    setFilters((prev) => ({
      ...prev,
      [filterType]: value,
    }));
  };

  const toggleFilterDropdown = (filterType) => {
    setShowFilters((prev) => ({
      ...prev,
      [filterType]: !prev[filterType],
    }));
  };

  const handleFlagVideo = async (videoId) => {
    try {
      const batchId = videoId?.split("-")[0];
      const videoIndex = parseInt(videoId?.split("-")[1]);
            
      const response = await videoService.flagVideo(batchId, videoIndex);
      if (response.success) {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === videoId ? { ...v, flagged: !v.flagged } : v
          )
        );
        setToast({
          message: "Video flag status updated",
          type: "success",
          isVisible: true,
        });
      } else {
        setToast({
          message: "Failed to update flag status",
          type: "error",
          isVisible: true,
        });
      }
    } catch (error) {
      console.error("Error flagging video:", error);
      setToast({
        message: "Failed to update flag status",
        type: "error",
        isVisible: true,
      });
    }
  };

  const downloadAllVideos = async () => {
    try {
      const ensureJSZip = async () => {
        if (window.JSZip) return window.JSZip;
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
        return window.JSZip;
      };

      const all = filteredVideos && filteredVideos.length > 0 ? filteredVideos : videos;
      const items = all.filter(v => v.videoUrl).map(v => ({ id: v.id, url: v.videoUrl }));
      if (items.length === 0) {
        setToast({ message: 'No downloadable videos found', type: 'info', isVisible: true });
        return;
      }

      setToast({ message: `Preparing ZIP... (${items.length} videos)`, type: 'info', isVisible: true });
      const JSZip = await ensureJSZip();
      const zip = new JSZip();

      let idx = 0;
      const concurrency = 3;
      const results = new Array(items.length);
      const worker = async () => {
        while (idx < items.length) {
          const i = idx++;
          const it = items[i];
          try {
            const res = await fetch(it.url, { headers: { 'Accept': 'video/mp4,video/*;q=0.9,*/*;q=0.8' } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            zip.file(`video-${it.id}.mp4`, blob);
            results[i] = { ok: true };
          } catch (e) {
            console.error('ZIP fetch failed', it.url, e);
            results[i] = { ok: false };
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(zipBlob);
      a.href = url;
      a.download = `all-videos.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const failed = results.filter(r => !r?.ok).length;
      setToast({ message: failed === 0 ? `ZIP ready: ${items.length} videos` : `ZIP ready with ${failed} fetch failures`, type: failed === 0 ? 'success' : 'warning', isVisible: true });
    } catch (error) {
      console.error('Error zipping videos:', error);
      setToast({ message: 'Failed to prepare ZIP', type: 'error', isVisible: true });
    }
  };

  const downloadBatchAsZip = async (batchId) => {
    try {
      const ensureJSZip = async () => {
        if (window.JSZip) return window.JSZip;
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
        return window.JSZip;
      };

      const items = videos.filter(v => v.batchId === batchId && v.videoUrl).map(v => ({ id: v.id, url: v.videoUrl }));
      if (items.length === 0) {
        setToast({ message: 'No downloadable videos in this batch', type: 'info', isVisible: true });
        return;
      }

      setToast({ message: `Preparing ZIP... (${items.length} videos)`, type: 'info', isVisible: true });
      const JSZip = await ensureJSZip();
      const zip = new JSZip();

      let idx = 0;
      const concurrency = 3;
      const results = new Array(items.length);
      const worker = async () => {
        while (idx < items.length) {
          const i = idx++;
          const it = items[i];
          try {
            const res = await fetch(it.url, { headers: { 'Accept': 'video/mp4,video/*;q=0.9,*/*;q=0.8' } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            zip.file(`video-${it.id}.mp4`, blob);
            results[i] = { ok: true };
          } catch (e) {
            console.error('ZIP fetch failed', it.url, e);
            results[i] = { ok: false };
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(zipBlob);
      a.href = url;
      a.download = `batch-${batchId}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const failed = results.filter(r => !r?.ok).length;
      setToast({ message: failed === 0 ? `ZIP ready: ${items.length} videos` : `ZIP ready with ${failed} fetch failures`, type: failed === 0 ? 'success' : 'warning', isVisible: true });
    } catch (error) {
      console.error('Error zipping batch:', error);
      setToast({ message: 'Failed to prepare batch ZIP', type: 'error', isVisible: true });
    }
  };

  const getRatingColor = (rating) => {
    switch (rating) {
      case "good":
        return "bg-green-500";
      case "neutral":
        return "bg-yellow-500";
      case "bad":
        return "bg-red-500";
      default:
        return "bg-gray-400";
    }
  };

  const getRatingIcon = (rating) => {
    if (!rating) return null; // unrated -> blank state
    const knownEmoji = ["😊", "🙂", "😐", "☹️", "😞", "😔", "😄", "😀", "😃", "😁"];
    if (typeof rating === 'string' && knownEmoji.includes(rating.trim())) {
      return <span className="text-xl sm:text-2xl leading-none">{rating}</span>;
    }
    const normalized = (rating || '').toString().toLowerCase();
    const emoji = normalized === "good" ? "😊" : normalized === "bad" ? "☹️" : normalized === "neutral" ? "😐" : '';
    if (!emoji) return null;
    return <span className="text-xl sm:text-2xl leading-none">{emoji}</span>;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Truncate long text for better display
  const truncateText = (text, maxLength = 50) => {
    if (!text) return "";
    return text.length > maxLength
      ? text.substring(0, maxLength) + "..."
      : text;
  };

  // Format user name consistently
  const formatUserName = (userData) => {
    if (!userData) return "Unknown User";

    // Try multiple possible name fields
    const userName =
      userData.name ||
      userData.username ||
      userData.full_name ||
      userData.first_name ||
      userData.author;

    // If no name found, use email as fallback, then ID as last resort
    if (userName) return userName;
    if (userData.email) return userData.email;
    if (userData.id) return `User ${userData.id}`;

    return "Unknown User";
  };

  // Generate a friendly name for users without names
  const generateFriendlyName = (userData) => {
    if (!userData) return "Unknown User";

    // If user already has a name, return it
    const existingName = formatUserName(userData);
    if (existingName && !existingName.startsWith("User ")) {
      return existingName;
    }

    // Generate a friendly name based on available data
    if (userData.email) {
      const emailPrefix = userData.email.split("@")[0];
      // Capitalize first letter and make it look like a name
      return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
    }

    // If we have an ID, create a more friendly name
    if (userData.id) {
      return `User_${userData.id}`;
    }

    return "Unknown User";
  };

  // Active filters count
  const activeFiltersCount = Object.values(filters).filter(
    (value) => value !== ""
  ).length;

  const handleDownloadSelected = () => {
    const v = selectedVideo;
    if (!v) return;
    if (v.videoUrl) {
      const link = document.createElement("a");
      link.href = v.videoUrl;
      link.download = `video-${v.id}.mp4`;
      link.target = "_blank";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setToast({ message: "Download started", type: "success", isVisible: true });
    } else {
      setToast({ message: "Video URL not available", type: "warning", isVisible: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      {/* Top Header */}
      <div className="bg-[#0A0A0A] border-b border-[#333] px-3 sm:px-4 lg:px-6 py-3 sm:py-4 lg:py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6 gap-3 sm:gap-4">
          <h1 className="text-lg sm:text-xl lg:text-2xl font-medium text-white">
            Video Viewer
          </h1>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <button
              onClick={downloadAllVideos}
              className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <Download size={16} />
              <span className="hidden sm:inline">Download All</span>
              <span className="sm:hidden">Download</span>
            </button>
            <button
              onClick={clearAllFilters}
              className="px-3 sm:px-4 py-2 bg-transparent border border-[#444] rounded text-sm text-gray-300 hover:bg-[#1A1A1A] transition-colors"
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Mobile Filter Toggle */}
        <div className="lg:hidden mb-4">
          <button
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            className="flex items-center gap-2 px-4 py-2 bg-[#1A1A1A] border border-[#333] rounded text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors w-full justify-center"
          >
            <Filter size={16} />
            Filters {activeFiltersCount > 0 && `(${activeFiltersCount})`}
            <ChevronDown
              size={16}
              className={`transition-transform ${
                showMobileFilters ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {/* Desktop Filters */}
        <div className="hidden lg:flex flex-col xl:flex-row items-start xl:items-center gap-3 xl:gap-4 flex-wrap">
          {/* Date Filter */}
          <div className="flex items-center gap-2 bg-[#1A1A1A] border border-[#333] rounded px-3 py-2">
            <Calendar size={16} className="text-gray-400" />
            <input
              type="date"
              value={filters.dateRange?.start || ""}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) =>
                handleFilterChange("dateRange", {
                  ...filters.dateRange,
                  start: e.target.value,
                })
              }
              className="px-2 py-1 bg-transparent text-xs sm:text-sm text-gray-300 border border-[#333] rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <span className="text-gray-500 text-xs">to</span>
            <input
              type="date"
              value={filters.dateRange?.end || ""}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) =>
                handleFilterChange("dateRange", {
                  ...filters.dateRange,
                  end: e.target.value,
                })
              }
              className="px-2 py-1 bg-transparent text-xs sm:text-sm text-gray-300 border border-[#333] rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Rating Filters */}
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                handleFilterChange(
                  "rating",
                  filters.rating === "good" ? "" : "good"
                )
              }
              className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs transition-colors ${
                filters.rating === "good"
                  ? "bg-green-500"
                  : "bg-gray-600 hover:bg-green-500"
              }`}
            >
              😊
            </button>
            <button
              onClick={() =>
                handleFilterChange(
                  "rating",
                  filters.rating === "neutral" ? "" : "neutral"
                )
              }
              className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs transition-colors ${
                filters.rating === "neutral"
                  ? "bg-yellow-500"
                  : "bg-gray-600 hover:bg-yellow-500"
              }`}
            >
              😐
            </button>
            <button
              onClick={() =>
                handleFilterChange(
                  "rating",
                  filters.rating === "bad" ? "" : "bad"
                )
              }
              className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs transition-colors ${
                filters.rating === "bad"
                  ? "bg-red-500"
                  : "bg-gray-600 hover:bg-red-500"
              }`}
            >
              ☹️
            </button>
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-0 max-w-md">
            <Search
              size={16}
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              placeholder="Search videos..."
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#1A1A1A] border border-[#333] rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Author Filter */}
          <div
            className="relative"
            ref={(el) => (filterRefs.current.author = el)}
          >
            <button
              onClick={() => toggleFilterDropdown("author")}
              className="flex items-center gap-2 bg-[#1A1A1A] border border-[#333] rounded px-3 py-2 text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors min-w-[120px]"
            >
              <User size={16} className="text-gray-400" />
              <span className="truncate">{filters.author || "Author"}</span>
              <ChevronDown
                size={14}
                className={`transition-transform ${
                  showFilters.author ? "rotate-180" : ""
                }`}
              />
            </button>
            {showFilters.author && (
              <div className="absolute top-full left-0 mt-1 bg-[#1A1A1A] border border-[#333] rounded shadow-lg z-10 min-w-[200px] max-h-60 overflow-y-auto">
                <div className="p-2 border-b border-[#333]">
                  <input
                    type="text"
                    placeholder="Search authors..."
                    className="w-full px-2 py-1 bg-[#0A0A0A] border border-[#444] rounded text-xs text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                {filterOptions.authors.map((author) => (
                  <button
                    key={author}
                    onClick={() => {
                      handleFilterChange(
                        "author",
                        filters.author === author ? "" : author
                      );
                      setShowFilters((prev) => ({ ...prev, author: false }));
                    }}
                    className="w-full px-3 py-2 text-left text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors border-b border-[#333] last:border-b-0"
                  >
                    {truncateText(author, 30)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* System Prompt Filter - Enhanced */}
          <div
            className="relative"
            ref={(el) => (filterRefs.current.systemPrompt = el)}
          >
            <button
              onClick={() => toggleFilterDropdown("systemPrompt")}
              className="flex items-center gap-2 bg-[#1A1A1A] border border-[#333] rounded px-3 py-2 text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors min-w-[140px] max-w-[300px]"
            >
              <span
                className="truncate text-left"
                title={filters.systemPrompt || "System Prompt"}
              >
                {filters.systemPrompt ? (
                  <>
                    {truncateText(filters.systemPrompt, 35)}
                    {filters.systemPrompt.length > 35 && (
                      <span className="text-gray-400 ml-1">...</span>
                    )}
                  </>
                ) : (
                  "System Prompt"
                )}
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${
                  showFilters.systemPrompt ? "rotate-180" : ""
                } flex-shrink-0`}
              />
            </button>
            {showFilters.systemPrompt && (
              <div className="absolute top-full mt-1 bg-[#1A1A1A] border border-[#333] rounded shadow-lg z-10 min-w-[300px] max-w-[500px] max-h-72 overflow-y-auto left-0 xl:left-auto xl:right-0">
                <div className="p-3 border-b border-[#333] bg-[#0A0A0A]">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-white">
                      System Prompts
                    </h4>
                    <button
                      onClick={() =>
                        setShowFilters((prev) => ({
                          ...prev,
                          systemPrompt: false,
                        }))
                      }
                      className="text-gray-400 hover:text-white transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Search system prompts..."
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#444] rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {filterOptions.systemPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => {
                        handleFilterChange(
                          "systemPrompt",
                          filters.systemPrompt === prompt ? "" : prompt
                        );
                        setShowFilters((prev) => ({
                          ...prev,
                          systemPrompt: false,
                        }));
                      }}
                      className="w-full p-2 text-left text-xs text-gray-300 hover:bg-[#2A2A2A] transition-colors border-b border-[#333] last:border-b-0"
                    >
                      <div className="text-left">
                        <div className="font-medium text-white mb-1 line-clamp-2">
                          {truncateText(prompt, 80)}
                        </div>
                        {prompt.length > 80 && (
                          <div className="text-gray-400 text-xs line-clamp-1">
                            {prompt.substring(80, 150)}...
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Video Model Filter */}
          <div
            className="relative"
            ref={(el) => (filterRefs.current.videoModel = el)}
          >
            <button
              onClick={() => toggleFilterDropdown("videoModel")}
              className="flex items-center gap-2 bg-[#1A1A1A] border border-[#333] rounded px-3 py-2 text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors min-w-[120px]"
            >
              <span className="truncate">
                {filters.videoModel || "Video Model"}
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${
                  showFilters.videoModel ? "rotate-180" : ""
                }`}
              />
            </button>
            {showFilters.videoModel && (
              <div className="absolute top-full left-0 mt-1 bg-[#1A1A1A] border border-[#333] rounded shadow-lg z-10 min-w-[200px] max-h-60 overflow-y-auto">
                <div className="p-2 border-b border-[#333]">
                  <input
                    type="text"
                    placeholder="Search models..."
                    className="w-full px-2 py-1 bg-[#0A0A0A] border border-[#444] rounded text-xs text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                {filterOptions.videoModels.map((model) => (
                  <button
                    key={model}
                    onClick={() => {
                      handleFilterChange(
                        "videoModel",
                        filters.videoModel === model ? "" : model
                      );
                      setShowFilters((prev) => ({
                        ...prev,
                        videoModel: false,
                      }));
                    }}
                    className="w-full px-3 py-2 text-left text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors border-b border-[#333] last:border-b-0"
                  >
                    {truncateText(model, 30)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* LLM Model Filter */}
          <div
            className="relative"
            ref={(el) => (filterRefs.current.llmModel = el)}
          >
            <button
              onClick={() => toggleFilterDropdown("llmModel")}
              className="flex items-center gap-2 bg-[#1A1A1A] border border-[#333] rounded px-3 py-2 text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors min-w-[120px]"
            >
              <span className="truncate">
                {filters.llmModel || "LLM Models"}
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${
                  showFilters.llmModel ? "rotate-180" : ""
                }`}
              />
            </button>
            {showFilters.llmModel && (
              <div className="absolute top-full left-0 mt-1 bg-[#1A1A1A] border border-[#333] rounded shadow-lg z-10 min-w-[200px] max-h-60 overflow-y-auto">
                <div className="p-2 border-b border-[#333]">
                  <input
                    type="text"
                    placeholder="Search models..."
                    className="w-full px-2 py-1 bg-[#0A0A0A] border border-[#444] rounded text-xs text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                {filterOptions.llmModels.map((model) => (
                  <button
                    key={model}
                    onClick={() => {
                      handleFilterChange(
                        "llmModel",
                        filters.llmModel === model ? "" : model
                      );
                      setShowFilters((prev) => ({ ...prev, llmModel: false }));
                    }}
                    className="w-full px-3 py-2 text-left text-xs sm:text-sm text-gray-300 hover:bg-[#2A2A2A] transition-colors border-b border-[#333] last:border-b-0"
                  >
                    {truncateText(model, 30)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Filters Panel */}
        {showMobileFilters && (
          <div className="lg:hidden mt-4 p-4 bg-[#1A1A1A] border border-[#333] rounded-lg">
            <div className="space-y-4">
              {/* Mobile Search */}
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  placeholder="Search videos..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-[#0A0A0A] border border-[#333] rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Mobile Rating Filters */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Rating
                </label>
                <div className="flex gap-2">
                  {["good", "neutral", "bad"].map((rating) => (
                    <button
                      key={rating}
                      onClick={() =>
                        handleFilterChange(
                          "rating",
                          filters.rating === rating ? "" : rating
                        )
                      }
                      className={`px-3 py-2 rounded text-sm transition-colors ${
                        filters.rating === rating
                          ? "bg-blue-600 text-white"
                          : "bg-[#0A0A0A] text-gray-300 border border-[#333] hover:bg-[#2A2A2A]"
                      }`}
                    >
                      {rating === "good" && "😊 Good"}
                      {rating === "neutral" && "😐 Neutral"}
                      {rating === "bad" && "☹️ Bad"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Dropdown Filters */}
              {["author", "systemPrompt", "videoModel", "llmModel"].map(
                (filterType) => (
                  <div key={filterType}>
                    <label className="block text-sm font-medium text-gray-300 mb-2 capitalize">
                      {filterType === "systemPrompt"
                        ? "System Prompt"
                        : filterType === "videoModel"
                        ? "Video Model"
                        : filterType === "llmModel"
                        ? "LLM Model"
                        : filterType}
                    </label>
                    {filterType === "systemPrompt" ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="Search system prompts..."
                          className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#333] rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <div className="max-h-32 overflow-y-auto border border-[#333] rounded">
                          {filterOptions.systemPrompts?.map((option) => (
                            <button
                              key={option}
                              onClick={() =>
                                handleFilterChange(
                                  filterType,
                                  filters[filterType] === option ? "" : option
                                )
                              }
                              className={`w-full p-2 text-left text-xs border-b border-[#333] last:border-b-0 transition-colors ${
                                filters[filterType] === option
                                  ? "bg-blue-600 text-white"
                                  : "bg-[#0A0A0A] text-gray-300 hover:bg-[#2A2A2A]"
                              }`}
                            >
                              <div className="line-clamp-2 break-words">
                                {truncateText(option, 50)}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <select
                        value={filters[filterType] || ""}
                        onChange={(e) =>
                          handleFilterChange(filterType, e.target.value)
                        }
                        className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#333] rounded text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">
                          All{" "}
                          {filterType === "videoModel"
                            ? "Video Models"
                            : filterType === "llmModel"
                            ? "LLM Models"
                            : filterType + "s"}
                        </option>
                        {filterOptions[
                          filterType === "videoModel"
                            ? "videoModels"
                            : filterType === "llmModel"
                            ? "llmModels"
                            : filterType + "s"
                        ]?.map((option) => (
                          <option key={option} value={option}>
                            {truncateText(option, 40)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* Batch Loading Progress */}
      {(batchLoadingProgress.isLoading || batchLoadingProgress.hasError) && (
        <div
          className={`mb-4 p-4 rounded-lg border ${
            batchLoadingProgress.hasError
              ? "bg-red-900/20 border-red-800"
              : "bg-blue-900/20 border-blue-800"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              {batchLoadingProgress.isLoading ? (
                <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <div className="w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                  <X className="w-2.5 h-2.5 text-white" />
                </div>
              )}
              <span
                className={`font-medium ${
                  batchLoadingProgress.hasError
                    ? "text-red-300"
                    : "text-blue-300"
                }`}
              >
                {batchLoadingProgress.hasError
                  ? "Error loading videos"
                  : "Loading videos..."}
              </span>
            </div>
            <div
              className={`text-sm ${
                batchLoadingProgress.hasError ? "text-red-400" : "text-blue-400"
              }`}
            >
              {batchLoadingProgress.hasError
                ? "Retry available"
                : `${batchLoadingProgress.currentBatch} • ${batchLoadingProgress.totalLoaded} loaded`}
            </div>
          </div>

          {batchLoadingProgress.isLoading && (
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                style={{
                  width: batchLoadingProgress.hasMore
                    ? `${Math.min(
                        (batchLoadingProgress.currentBatch / 10) * 100,
                        90
                      )}%`
                    : "100%",
                }}
              ></div>
            </div>
          )}

          <div
            className={`text-xs mt-1 ${
              batchLoadingProgress.hasError ? "text-red-400" : "text-blue-400"
            }`}
          >
            {batchLoadingProgress.hasError ? (
              <div className="flex items-center justify-between">
                <span>{batchLoadingProgress.errorMessage}</span>
                <button
                  onClick={handleRetry}
                  className="ml-2 px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded transition-colors duration-200"
                >
                  Retry
                </button>
              </div>
            ) : batchLoadingProgress.hasMore ? (
              ""
            ) : (
              "All videos loaded successfully!"
            )}
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && videos.length === 0 && (
        <div className="flex flex-col items-center justify-center min-h-[400px] py-20">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400"></div>
            <p className="text-lg text-gray-300">Loading videos...</p>
            <p className="text-sm text-gray-500">
              Please wait while we fetch your video data
            </p>
            {batchLoadingProgress.isLoading && (
              <div className="mt-4 w-64">
                <div className="flex justify-between text-xs text-gray-400 mb-1">
                  <span>Loading videos...</span>
                  <span>{batchLoadingProgress.totalLoaded} loaded</span>
                </div>
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                    style={{
                      width: batchLoadingProgress.hasMore
                        ? `${Math.min(
                            (batchLoadingProgress.currentBatch / 10) * 100,
                            90
                          )}%`
                        : "100%",
                    }}
                  ></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Video Grid */}
      {videos.length > 0 ? (
        <>
          {Object.entries(groupedVideos).map(([groupKey, promptVideos]) => {
            // Extract the prompt from the group key (remove generation ID)
            const promptKey = groupKey.split("__")[0];

            return (
              <div key={groupKey} className="mb-8">
                {/* User Prompt Group Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-3">
                  <div className="flex-1 min-w-0">
                    <h2 className="text-sm font-normal text-gray-300 mb-1 line-clamp-3 leading-relaxed">
                      {promptKey}
                    </h2>
                    <p className="text-xs text-gray-500">
                      {promptVideos[0].timestamp} •{" "}
                      {generateFriendlyName({
                        name: promptVideos[0].author,
                        id: promptVideos[0].batchId?.split("-")[0] || "unknown",
                      })}
                    </p>
                  </div>
                  <button
                  onClick={() => downloadBatchAsZip(promptVideos[0]?.batchId)}
                    className="flex items-center justify-center gap-2 px-3 py-1 bg-gray-600 text-white rounded text-sm hover:bg-gray-700 transition-colors w-full sm:w-auto flex-shrink-0"
                  >
                    <Download size={14} />
                    Download All
                  </button>
                </div>

                {/* Videos Grid for this prompt */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-3 gap-3 sm:gap-4 lg:gap-6">
                  {promptVideos?.map((video) => (
                    <div
                      key={video.id}
                      className="bg-[#1A1A1A] rounded-lg border border-[#333] overflow-hidden hover:border-[#444] transition-colors cursor-pointer"
                      onClick={() => setSelectedVideo(video)}
                    >
                      {/* Video Thumbnail */}
                      <div className="relative aspect-video bg-[#0A0A0A]">
                        {video.videoUrl ? (
                          <video
                            src={video.videoUrl}
                            className="w-full h-full object-cover cursor-pointer"
                            onDoubleClick={() => {
                              setSelectedVideo(video);
                              setShowAdminReviewModal(true);
                            }}
                            muted
                            preload="metadata"
                          />
                        ) : (
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            className="w-full h-full object-cover cursor-pointer"
                            onDoubleClick={() => { setSelectedVideo(video); setShowAdminReviewModal(true); }}
                          />
                        )}
                        <button
                          className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 opacity-0 hover:opacity-100 transition-opacity"
                          onClick={() => setSelectedVideo(video)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setSelectedVideo(video);
                            setShowAdminReviewModal(true);
                          }}
                        >
                          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center">
                            <div className="w-0 h-0 border-l-8 sm:border-l-10 border-l-white border-y-6 sm:border-y-8 border-y-transparent ml-1.5 sm:ml-2"></div>
                          </div>
                        </button>
                        <button
                          className="absolute top-2 right-2 w-8 h-8 bg-black bg-opacity-50 rounded-full flex items-center justify-center text-white text-xl hover:bg-opacity-70 transition-all"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedVideo(video);
                            setShowInlineModal(true);
                          }}
                        >
                          ⋯
                        </button>
                      </div>

                      {/* Video Info */}
                      <div className="p-3 sm:p-4">
                        <div className="flex items-start justify-between mb-2">
                          {/* <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm text-gray-300 line-clamp-2 mb-1">
                              {video.title}
                            </p>
                          </div> */}
                        </div>

                        {/* Prompt line with rating on the right (rating is compulsory) */}
                        {/* <div className="flex items-center justify-between mt-2 gap-3">
                            {(() => {
                              // Show the original user prompt (now available from API)
                              const originalUserPrompt = video.original_user_prompt || video.originalGen?.original_user_prompt || '';
                              const titleText = (video.title || '').toString().trim();
                              
                              // Show original user prompt if available and different from title
                              if (originalUserPrompt && originalUserPrompt !== titleText) {
                                return (
                                  <p className="text-xs text-gray-400 line-clamp-2 flex-1">
                                    {originalUserPrompt}
                                  </p>
                                );
                              }
                              
                              return null;
                            })()}
                         
                        </div> */}

                        {/* Comment row with rating+flag aligned right; stable layout whether comment exists or not */}
                        <div className="flex items-center justify-between mt-2">
                          <p className="text-sm text-gray-300 line-clamp-2 flex-1 min-h-[1.25rem]">
                            {video.comment || ''}
                          </p>
                          <div className="flex items-center gap-3 flex-shrink-0">
                            {getRatingIcon(video.rating)}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleFlagVideo(video.id);
                              }}
                              className="relative"
                              title={video.flagged ? 'Unflag' : 'Flag'}
                            >
                              <Flag
                                size={20}
                                className="text-gray-400 hover:text-red-500 transition-colors"
                              />
                              {video.flagged && (
                                <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></div>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#333]">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (video.videoUrl) {
                                window.open(video.videoUrl, "_blank");
                              } else {
                                setToast({
                                  message: "Video URL not available",
                                  type: "warning",
                                  isVisible: true,
                                });
                              }
                            }}
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors"
                          >
                            <Play size={12} />
                            Play
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (video.videoUrl) {
                                const link = document.createElement("a");
                                link.href = video.videoUrl;
                                link.download = `video-${video.id}.mp4`;
                                link.target = "_blank";
                                link.style.display = "none";
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                setToast({
                                  message: "Download started",
                                  type: "success",
                                  isVisible: true,
                                });
                              } else {
                                setToast({
                                  message: "Video URL not available",
                                  type: "warning",
                                  isVisible: true,
                                });
                              }
                            }}
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors"
                          >
                            <Download size={12} />
                            Download
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* End of videos indicator */}
          {/* {!batchLoadingProgress.isLoading && videos.length > 0 && (
              <div className="text-center py-8 text-gray-500">
                <p>All videos loaded ({videos.length} total)</p>
              </div>
            )} */}

          {/* Loading more indicator */}
          {/* {batchLoadingProgress.isLoading && videos.length > 0 && (
              <div className="text-center py-8 text-blue-400">
                <div className="flex items-center justify-center gap-3">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-400 border-t-transparent"></div>
                  <p>Loading more videos...</p>
                </div>
                <p className="text-sm text-gray-500 mt-2">
                  Batch {batchLoadingProgress.currentBatch} • {batchLoadingProgress.totalLoaded} loaded so far
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  ✅ Videos are displayed as they arrive - no need to wait for all batches!
                </p>
                <div className="mt-3 p-3 bg-blue-900/20 rounded-lg border border-blue-800/30">
                  <p className="text-xs text-blue-300">
                    🚀 Sequential loading prevents database overload and shows results faster
                  </p>
                </div>
              </div>
            )} */}

          {/* Load More Button */}
          {!batchLoadingProgress.isLoading && videos.length > 0 && (
            <div className="text-center py-8">
              <button
                onClick={loadMoreVideos}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200 flex items-center gap-2 mx-auto"
              >
                <Download className="w-4 h-4" />
                Load More Videos
              </button>
              {/* <p className="text-sm text-gray-500 mt-2">
                  Load additional videos quickly
                </p> */}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center min-h-[400px] py-20">
          
        </div>
      )}

      {/* Details handled by VideoDetailsModal (read-only). Inline modal removed */}
      {showInlineModal && selectedVideo && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1A1A] rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg sm:text-xl font-medium text-white">Video Details</h2>
                <button
                  onClick={() => { setShowInlineModal(false); setSelectedVideo(null); }}
                  className="text-gray-400 hover:text-white transition-colors text-xl"
                >
                  ✕
                </button>
              </div>
              <div className="aspect-video bg-[#0A0A0A] rounded-lg mb-4">
                {selectedVideo.videoUrl ? (
                  <video src={selectedVideo.videoUrl} controls className="w-full h-full object-cover rounded-lg" poster={selectedVideo.thumbnail} />
                ) : (
                  <img src={selectedVideo.thumbnail} alt={selectedVideo.title} className="w-full h-full object-cover rounded-lg" />
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Title</h3>
                  <p className="text-sm text-gray-400">{selectedVideo.original_user_prompt}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Refined Prompt</h3>
                  <p className="text-sm text-gray-400">{selectedVideo.refinedPrompt}</p>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Timestamp</h3>
                  <p className="text-sm text-gray-400">{selectedVideo.timestamp}</p>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Author</h3>
                  <p className="text-sm text-gray-400">{selectedVideo.author}</p>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Video Model</h3>
                  <p className="text-sm text-gray-400">{selectedVideo.videoModel}</p>
                </div>

                {/* <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">LLM Model</h3>
                  <p className="text-sm text-gray-400">
                   {selectedVideo.llmModel}
                  </p>
                </div> */}

                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Comment</h3>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm text-gray-400 flex-1">
                      {selectedVideo.comment ? selectedVideo.comment : 'No comment found'}
                    </p>
                    {selectedVideo.rating ? getRatingIcon(selectedVideo.rating) : (
                      <span className="text-xs text-gray-500 whitespace-nowrap">No rating found</span>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <h3 className="text-sm font-medium text-gray-300 mb-1">Rating</h3>
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    {selectedVideo.rating ? getRatingIcon(selectedVideo.rating) : (
                      <span className="text-xs text-gray-500">No rating found</span>
                    )}
                  </div>
                </div>

                {selectedVideo.detailedRatings && typeof selectedVideo.detailedRatings === 'object' && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-300 mb-1">Detailed Ratings</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-300">
                      {Object.entries(selectedVideo.detailedRatings).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between bg-[#0A0A0A] border border-[#333] rounded px-2 py-1">
                          <span className="text-gray-400 mr-2 capitalize">{k.replace(/_/g, ' ')}</span>
                          <span className="text-white">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(() => {
                  let tagsArr = [];
                  const raw = selectedVideo.tags;
                  if (Array.isArray(raw)) {
                    tagsArr = raw;
                  } else if (raw && typeof raw === 'object') {
                    tagsArr = Object.entries(raw)
                      .filter(([k]) => isNaN(Number(k)))
                      .filter(([k]) => k !== 'rating' && k !== 'ratingEmoji' && k !== 'detailed_ratings' && k !== 'detailed_comment' && k !== 'comment')
                      .map(([, v]) => v)
                      .flat()
                      .filter(Boolean);
                  }
                  return Array.isArray(tagsArr) && tagsArr.length > 0 ? (
                    <div>
                      <h3 className="text-sm font-medium text-gray-300 mb-1">Tags</h3>
                      <div className="flex flex-wrap gap-2">
                        {tagsArr.map((t, i) => (
                          <span key={`sel-${selectedVideo.id}-tag-${i}`} className="px-2 py-1 bg-[#2A2A2A] text-gray-200 text-xs rounded border border-[#333]">
                            {String(t)}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h3 className="text-sm font-medium text-gray-300 mb-1">Tags</h3>
                      <span className="text-xs text-gray-500">No tags found</span>
                    </div>
                  );
                })()}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4 border-t border-[#333]">
                  <button
                    onClick={() => {
                      if (selectedVideo.videoUrl) {
                        window.open(selectedVideo.videoUrl, "_blank");
                      } else {
                        setToast({ message: "Video URL not available", type: "warning", isVisible: true });
                      }
                    }}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                  >
                    <Play size={16} />
                    Play Video
                  </button>
                  <button
                    onClick={() => {
                      if (selectedVideo.videoUrl) {
                        const link = document.createElement("a");
                        link.href = selectedVideo.videoUrl;
                        link.download = `video-${selectedVideo.id}.mp4`;
                        link.target = "_blank";
                        link.style.display = "none";
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        setToast({ message: "Download started", type: "success", isVisible: true });
                      } else {
                        setToast({ message: "Video URL not available", type: "warning", isVisible: true });
                      }
                    }}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg text-sm hover:bg-gray-700 transition-colors"
                  >
                    <Download size={16} />
                    Download
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAdminReviewModal && selectedVideo && (
        <AdminVideoReviewModal
          video={selectedVideo}
          isOpen={showAdminReviewModal}
          onClose={() => setShowAdminReviewModal(false)}
          onFlagVideo={(id) => handleFlagVideo(selectedVideo.id)}
          showFlagButton={true}
        />
      )}

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast((prev) => ({ ...prev, isVisible: false }))}
      />
    </div>
  );
};

export default VideoViewerTab;
