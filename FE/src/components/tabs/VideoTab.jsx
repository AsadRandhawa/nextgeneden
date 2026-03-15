import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Sparkles,
  Check,
  X,
  Clock,
  RotateCcw,
  RotateCw,
  Trash2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  MoreHorizontal,
  Play,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
} from "lucide-react";
import * as videoService from "../../services/videoService";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useVideoSession } from "../../contexts/VideoSessionContext";
import LoadingSpinner from "../LoadingSpinner";
import SystemPromptModal from "../common/SystemPromptModal";

const VideoTab = ({
  onVideoGenerationStarted,
  onVideoGenerationIdUpdated,
  setActiveTab,
  onShowToast,
  onVideoGenerationProgressUpdate,
  onVideoGenerationFailed,
}) => {
  const {
    selectedVideoModel,
    setSelectedVideoModel,
    selectedLLMs,
    setSelectedLLMs,
    systemPrompt,
    setSystemPrompt,
    selectedSystemPromptName,
    setSelectedSystemPromptName,
    selectedSystemPromptId,
    setSelectedSystemPromptId,
    userPrompt,
    setUserPrompt,
    refinedPrompts,
    setRefinedPrompts,
    selectedPromptsForGeneration,
    setSelectedPromptsForGeneration,
    referenceImages,
    setReferenceImages,
    selectedReferenceImage,
    setSelectedReferenceImage,
    hasRefinedOnce,
    setHasRefinedOnce,
    excludedPrompts,
    setExcludedPrompts,
    failedPrompts,
    setFailedPrompts,
    openDropdowns,
    setOpenDropdowns,
    dropdownSelections,
    setDropdownSelections,
    clearSession,
    forceReloadState,
  } = useVideoSession();

  // Local state that doesn't need persistence
  const [isRefining, setIsRefining] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeGenerationCount, setActiveGenerationCount] = useState(0);
  const [showViewProgressCTA, setShowViewProgressCTA] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generationId, setGenerationId] = useState(null);
  const [canRefine, setCanRefine] = useState(false);
  const [canGenerate, setCanGenerate] = useState(false);
  const [refineError, setRefineError] = useState(null);
  const [showRecentModal, setShowRecentModal] = useState(false);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentPrompts, setRecentPrompts] = useState([]);
  const [promptHistory, setPromptHistory] = useState([]);
  const [currentHistoryIndex, setCurrentHistoryIndex] = useState(-1);
  const [originalPromptForGeneration, setOriginalPromptForGeneration] =
    useState("");
  const [originalUserInput, setOriginalUserInput] = useState(""); // Store the original user input
  const [isGeneratingImagePrompt, setIsGeneratingImagePrompt] = useState(false);
  const [isUploading, setIsUploading] = useState(false); // New state for image upload
  const [showSystemPromptModal, setShowSystemPromptModal] = useState(false);
  const [forceUpdate, setForceUpdate] = useState(0); // Force re-render counter
  // Generation error UI (single-shot, manual retry)
  const [generationError, setGenerationError] = useState(null);
  // Track whether the prompt has been edited since the last successful refine
  // Default to false so refined results are preserved across tab switches/mounts
  const [editedSinceRefine, setEditedSinceRefine] = useState(false);
  // Client-side FIFO queue for video generation requests
  const [generationQueue, setGenerationQueue] = useState([]);
  const [isQueueProcessing, setIsQueueProcessing] = useState(false);
  const queueRef = useRef([]);
  const queueProcessingRef = useRef(false);
  const lastEnqueueRef = useRef({ hash: null, at: 0 });
  const currentTaskRef = useRef(null); // Track the task being processed
  const clickLockRef = useRef(0); // guard against rapid double-clicks
  const QUEUE_STORAGE_KEY = "videoGenerationQueue";

  // LocalStorage helpers for queue persistence
  const persistQueueToStorage = (queue) => {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue || []));
    } catch (_) {}
  };

  const loadQueueFromStorage = () => {
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  };

  // Available models and prompts
  const [videoModels, setVideoModels] = useState({});

  // Refs
  const fileInputRef = useRef(null);
  const promptSectionRef = useRef(null);
  const recentPanelRef = useRef(null);
  const { user } = useAuth();
  const { isDark } = useTheme();

  // LLM Model Cards - Single dropdown with all models, no provider splitting
  const llmModelCards = [
    {
      key: "all-models",
      name: "All Models",
      description: "Select from all available LLM models",
      icon: "🤖",
      versions: [
        {
          key: "none",
          name: "None",
          description: "No model selected",
          provider: "None",
        },
        {
          key: "gpt-4o-mini",
          name: "GPT-4o Mini",
          description: "Fast and efficient GPT-4 model",
          provider: "OpenAI",
        },
        {
          key: "gpt-4o",
          name: "GPT-4o",
          description: "Latest GPT-4 model with enhanced capabilities",
          provider: "OpenAI",
        },
        {
          key: "gpt-4.1",
          name: "GPT-4.1",
          description: "Advanced GPT-4 model",
          provider: "OpenAI",
        },
        {
          key: "claude-3.5-sonnet",
          name: "Claude 3.5 Sonnet",
          description: "Fast and capable Claude model",
          provider: "Anthropic",
        },
        {
          key: "claude-3.7-sonnet",
          name: "Claude 3.7 Sonnet",
          description: "Latest Claude model with enhanced capabilities",
          provider: "Anthropic",
        },
        {
          key: "claude-opus-4",
          name: "Claude Opus 4",
          description: "Most advanced Claude model",
          provider: "Anthropic",
        },
        {
          key: "gemini-2.0-flash",
          name: "Gemini 2.0 Flash",
          description: "Fast Gemini model for quick responses",
          provider: "Google",
        },
        {
          key: "gemini-2.5-flash",
          name: "Gemini 2.5 Flash",
          description: "Enhanced flash model from Google",
          provider: "Google",
        },
        {
          key: "gemini-2.5-pro",
          name: "Gemini 2.5 Pro",
          description: "Professional Gemini model with advanced features",
          provider: "Google",
        },
        {
          key: "deepseek-chat",
          name: "DeepSeek Chat",
          description: "Advanced chat model from DeepSeek",
          provider: "DeepSeek",
        },
        {
          key: "grok-3-beta",
          name: "Grok 3 Beta",
          description: "Experimental model from xAI",
          provider: "xAI",
        },
        {
          key: "llama-3.3-70b",
          name: "Llama 3.3 70B",
          description: "Large language model from Meta",
          provider: "Meta",
        },
      ],
    },
  ];

  // Load initial data
  useEffect(() => {
    loadInitialData();

    // Initialize prompt history with current user prompt if it exists
    if (userPrompt.trim()) {
      setPromptHistory([userPrompt]);
      setCurrentHistoryIndex(0);
      setLastUserPrompt(userPrompt);
    }
  }, []);

  // Force state reload when component mounts to prevent glitched state
  useEffect(() => {
    // Reset any potentially corrupted state on mount
    setForceUpdate((prev) => prev + 1);

    // Ensure all local states are properly initialized
    setIsRefining(false);
    setIsGenerating(false);
    setCanRefine(false);
    setCanGenerate(false);
    setRefineError(null);
    setShowRecentModal(false);
    setShowSystemPromptModal(false);
  }, []);

  // Add selected reference images to reference images when they change (consume once)
  useEffect(() => {
    if (!selectedReferenceImage) return;

    if (!Array.isArray(selectedReferenceImage)) {
      // Single image
      const isAlreadyAdded = referenceImages.find(
        (img) => img.id === selectedReferenceImage.id
      );
      if (!isAlreadyAdded) {
        const imageWithSource = {
          ...selectedReferenceImage,
          source: "imageTab",
        };
        setReferenceImages((prev) => [imageWithSource, ...prev]);
      }
    } else {
      // Multiple images - replace any prior ImageTab-sourced images
      const newImageTabImages = selectedReferenceImage.map((img) => ({
        ...img,
        source: "imageTab",
      }));
      setReferenceImages((prev) => {
        const nonImageTabImages = prev.filter(
          (img) => img.source !== "imageTab"
        );
        return [...newImageTabImages, ...nonImageTabImages];
      });
    }

    // Important: clear the selection to avoid repeated processing on re-renders
    try {
      setSelectedReferenceImage(null);
    } catch (_) {}
  }, [selectedReferenceImage]);

  // Track prompt history changes (but not during undo/redo operations)
  const [isUndoRedoOperation, setIsUndoRedoOperation] = useState(false);
  const [lastUserPrompt, setLastUserPrompt] = useState("");

  useEffect(() => {
    if (
      userPrompt.trim() &&
      !isUndoRedoOperation &&
      userPrompt !== lastUserPrompt
    ) {
      setPromptHistory((prev) => {
        const newHistory = [...prev, userPrompt];
        if (newHistory.length > 50) newHistory.shift();
        setCurrentHistoryIndex(newHistory.length - 1);
        setLastUserPrompt(userPrompt);
        return newHistory;
      });
    }
    if (isUndoRedoOperation) {
      setIsUndoRedoOperation(false);
    }
  }, [userPrompt, isUndoRedoOperation, lastUserPrompt]);

  useEffect(() => {
    if (
      !isUndoRedoOperation &&
      hasRefinedOnce &&
      editedSinceRefine &&
      userPrompt !== lastUserPrompt &&
      userPrompt.trim()
    ) {
      setRefinedPrompts({});
      setSelectedPromptsForGeneration(new Set());
      setExcludedPrompts(new Set());
      setFailedPrompts(new Set());
      setHasRefinedOnce(false);
      setGenerationId(null);
    }
  }, [userPrompt, isUndoRedoOperation, hasRefinedOnce, lastUserPrompt, editedSinceRefine]);

  // Check if user can edit prompt and generate video
  useEffect(() => {
    const hasValidPrompt = userPrompt.trim().length > 0;
    const hasValidSystemPrompt = systemPrompt.trim().length > 0;
    const hasSelectedLLMs = selectedLLMs.length > 0;
    const hasImages = referenceImages.length > 0;
    const hasRefinedPrompts =
      hasRefinedOnce && selectedPromptsForGeneration.size > 0;

    setCanRefine(
      hasValidPrompt && hasValidSystemPrompt && hasSelectedLLMs && editedSinceRefine
    );

    const canGenerateWithImages =
      hasImages && selectedVideoModel && selectedVideoModel !== "none";
    const canGenerateWithPrompts =
      hasRefinedPrompts && selectedVideoModel && selectedVideoModel !== "none";

    setCanGenerate(canGenerateWithImages || canGenerateWithPrompts);
  }, [
    userPrompt,
    systemPrompt,
    selectedLLMs,
    referenceImages,
    hasRefinedOnce,
    selectedPromptsForGeneration,
    selectedVideoModel,
    editedSinceRefine,
  ]);

  // Filter video models based on whether images are uploaded and user allowlist
  const allowedVideoModelsSet =
    Array.isArray(user?.allowedVideoModels) &&
    user.allowedVideoModels.length > 0
      ? new Set(user.allowedVideoModels)
      : null;

  const filteredVideoModels = Object.keys(videoModels).filter((modelKey) => {
    const model = videoModels[modelKey];
    if (!model) return false;
    if (model.isImageModel || model.category === "text-to-image") return false;
    if (allowedVideoModelsSet && !allowedVideoModelsSet.has("All")) {
      const modelName = model.name || modelKey;
      if (!allowedVideoModelsSet.has(modelName)) return false;
    }

    const hasImages = referenceImages.length > 0;
    const category = model.category || 'text-to-video'; // Default to text-to-video if category is missing

    if (hasImages) {
      // For image-to-video: model must support images
      return model.supportsImages === true;
    } else {
      // For text-to-video: include all video models (text-to-video, image-to-video, and video-to-video)
      return (category === 'text-to-video' || category === 'image-to-video' || category === 'video-to-video');
    }
  });

  // Reset selected video model when filtered models change
  useEffect(() => {
    if (selectedVideoModel && selectedVideoModel !== "none") {
      const currentModel = videoModels[selectedVideoModel];
      const hasImages = referenceImages.length > 0;
      const isValidForCurrentState =
        currentModel &&
        !currentModel.isImageModel &&
        currentModel.category !== "text-to-image" &&
        ((hasImages && currentModel.supportsImages) ||
          (!hasImages && currentModel.category === "text-to-video"));

      if (!isValidForCurrentState) {
        setSelectedVideoModel("none");
      }
    }
  }, [referenceImages.length, videoModels, selectedVideoModel]);

  const modelSupportsImages = videoModels[selectedVideoModel]?.supportsImages || false;
  const maxImages = videoModels[selectedVideoModel]?.maxImages || 0;
  const imageSlotsToShow = maxImages > 0 ? Math.min(maxImages, 3) : 3;

  const loadInitialData = async () => {
    try {
      const videoModelsRes = await videoService.getVideoModels();
      if (videoModelsRes.success) setVideoModels(videoModelsRes.models);
    } catch (error) {
      console.error("Error loading initial data:", error);
    }
  };

  // Keep queue ref in sync with state
  useEffect(() => {
    queueRef.current = generationQueue;
  }, [generationQueue]);

  // If queue has items and processor is idle, start processing immediately
  useEffect(() => {
    if (
      generationQueue &&
      generationQueue.length > 0 &&
      !queueProcessingRef.current
    ) {
      setTimeout(() => {
        processQueueIfIdle.current && processQueueIfIdle.current();
      }, 0);
    }
  }, [generationQueue]);
  useEffect(() => {
    const stored = loadQueueFromStorage();
    if (stored.length > 0) {
      setGenerationQueue(stored);
      setTimeout(() => {
        processQueueIfIdle.current && processQueueIfIdle.current();
      }, 0);
    }
  }, []);

  // Keep a synchronous lock mirror to avoid stale-state races
  useEffect(() => {
    queueProcessingRef.current = isQueueProcessing;
  }, [isQueueProcessing]);

  const waitForGenerationCompletion = async (
    generationId,
    { pollMs = 10000, maxMinutes = 60 } = {}
  ) => {
    const maxMs = maxMinutes * 60 * 1000;
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      try {
        const res = await videoService.getGenerationProgress(generationId);
        if (res?.success && res?.generation) {
          const status = res.generation.status;
          if (status === "completed" || status === "failed") {
            return status;
          }
        }
      } catch (_) {
        // Ignore transient errors and continue polling
      }
      await new Promise((r) => setTimeout(r, pollMs));
    }
    return "timeout";
  };

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Persisted in-flight generation guard (survives tab switches)
  const ACTIVE_KEY = "activeVideoGeneration";
  const IDEMPOTENCY_CACHE_KEY = "videoIdempotencyUsed";
  const getActiveGeneration = (clientTaskId = null) => {
    try {
      const activeGenerations = getActiveGenerations();
      if (clientTaskId) {
        return activeGenerations.find(gen => gen.clientTaskId === clientTaskId) || null;
      }
      // Return the first active generation for backward compatibility
      return activeGenerations.length > 0 ? activeGenerations[0] : null;
    } catch (_) {
      return null;
    }
  };
  const setActiveGeneration = (payload) => {
    try {
      // Get existing active generations
      const existing = getActiveGenerations();
      const updated = [...existing];
      
      // Find if this task already exists
      const existingIndex = updated.findIndex(gen => gen.clientTaskId === payload.clientTaskId);
      
      if (existingIndex >= 0) {
        // Update existing generation
        updated[existingIndex] = { ...updated[existingIndex], ...payload };
      } else {
        // Add new generation
        updated.push(payload);
      }
      
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(updated));
    } catch (_) {}
  };
  
  const getActiveGenerations = () => {
    try {
      const raw = localStorage.getItem(ACTIVE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  };
  
  const clearActiveGeneration = (clientTaskId = null) => {
    try {
      if (clientTaskId) {
        // Remove specific generation
        const existing = getActiveGenerations();
        const updated = existing.filter(gen => gen.clientTaskId !== clientTaskId);
        localStorage.setItem(ACTIVE_KEY, JSON.stringify(updated));
      } else {
        // Clear all generations
        localStorage.removeItem(ACTIVE_KEY);
      }
    } catch (_) {}
  };
  // Persist a short-term cache of recently used idempotency keys
  const getUsedIdempotencyKeys = () => {
    try {
      const raw = localStorage.getItem(IDEMPOTENCY_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return typeof parsed === "object" && parsed !== null ? parsed : {};
    } catch (_) {
      return {};
    }
  };
  const markIdempotencyUsed = (key) => {
    if (!key) return;
    try {
      const cache = getUsedIdempotencyKeys();
      cache[key] = Date.now();
      localStorage.setItem(IDEMPOTENCY_CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  };
  const isIdempotencyRecentlyUsed = (key, ttlMs = 10 * 60 * 1000) => {
    if (!key) return false;
    try {
      const cache = getUsedIdempotencyKeys();
      const ts = cache[key];
      if (!Number.isFinite(ts)) return false;
      return Date.now() - ts < ttlMs;
    } catch (_) {
      return false;
    }
  };
  
  const processQueueIfIdle = useRef(null);
  processQueueIfIdle.current = async () => {
    if (queueProcessingRef.current) return;
    // If any generation is currently marked active, skip kicking off new processing
    try {
      const actives = getActiveGenerations();
      if (Array.isArray(actives) && actives.length > 0) return;
    } catch (_) {}
    const snapshotQueue = loadQueueFromStorage();
    if (!snapshotQueue || snapshotQueue.length === 0) return;
    
    queueProcessingRef.current = true;
    setIsQueueProcessing(true);   
    for (let i = 0; i < snapshotQueue.length; i++) {
      const task = snapshotQueue[i];
      try {
        await processIndividualTask(task, i);
      } catch (error) {
        console.error(`Error processing task ${i}:`, error);
      }
    }
    
    queueProcessingRef.current = false;
    setIsQueueProcessing(false);
    setActiveGenerationCount(0);
    clearActiveGeneration();
  };

  // Process individual task (now handles batch tasks)
  const processIndividualTask = async (task, index) => {
    const taskId = task?.clientTaskId || null;
    try {
      const active = getActiveGeneration(task?.clientTaskId);
      if (active && active.clientTaskId === task?.clientTaskId) {
        return;
      }
    } catch (_) {}

    // Idempotency guard: if this exact batch was already submitted recently, skip
    try {
      if (isIdempotencyRecentlyUsed(task?.idempotencyKey)) {
        return;
      }
    } catch (_) {}

    const tempGenerationId = `temp-${Date.now()}-${index}`;
    const tempGenerationData = {
      id: tempGenerationId,
      userPrompt: task.userPromptSnapshot || task.userPrompt,
      selectedPrompts: task.promptsToUse,
      selectedLLMs: task.selectedLLMs,
      videoModel: task.selectedVideoModel,
      referenceImages: task.referenceImages,
      status: "generating",
      timestamp: new Date().toISOString(),
      progress: 0,
      totalVideos: task.promptsToUse.length,
      isTemporary: true,
    };

    if (onVideoGenerationStarted) {
      onVideoGenerationStarted(tempGenerationData);
    }
    // Ensure the progress CTA is visible immediately for the first generation
    try {
      setShowViewProgressCTA(true);
    } catch (_) {}

    let shouldContinueProcessing = true;

    try {
      const { mode, videoModel, selectedPrompts, referenceImages } =
        task.payload || {};
      // Fallback to legacy fields if payload not present
      
      // Mark this task as active before issuing the API call so remounts won't double-call
      setActiveGeneration({
        clientTaskId: task?.clientTaskId,
        startedAt: Date.now(),
      });

      
      // Mark idempotency as used before calling the API to avoid re-submission on remounts
      try { markIdempotencyUsed(task?.idempotencyKey); } catch (_) {}

      const response = await videoService.generateVideo(
        mode || "direct",
        videoModel || task.selectedVideoModel,
        selectedPrompts || task.promptsToUse,
        referenceImages || task.referenceImages.map((img) => img.url),
        task.idempotencyKey,
        selectedSystemPromptId,
        task.userPromptSnapshot || userPrompt
      );

      if (response?.success) {
        const hasErrors =
          Array.isArray(response.errors) && response.errors.length > 0;
        if (hasErrors) {
          if (onShowToast) {
            onShowToast({
              message: "Failed to generate videos. Please try again.",
              type: "error",
              isVisible: true,
            });
          }
          try { setShowViewProgressCTA(false); } catch (_) {}
          shouldContinueProcessing = false;
          return;
        } else {
          // Tell NextGen dashboard exactly how many credits to deduct visually!
          const successCount = response.generatedVideos?.length || (task.promptsToUse?.length || 1);
          if (successCount > 0) {
            window.parent.postMessage({
              type: 'EDEN_GENERATION_SUCCESS',
              cost: successCount * 10
            }, '*');
          }

          if (onVideoGenerationIdUpdated) {
            onVideoGenerationIdUpdated(tempGenerationId, response.generationId);
          }
          setActiveGeneration({
            clientTaskId: task?.clientTaskId,
            serverGenerationId: response.generationId,
            startedAt: Date.now(),
          });
          setShowViewProgressCTA(true);
        }
      } else if (
        response &&
        response.error &&
        String(response.error).includes("Generation limit exceeded")
      ) {
        console.error(`Task ${taskId} failed: Generation limit exceeded`);
        if (onShowToast) {
          onShowToast({
            message:
              "Generation limit exceeded. Please wait for reset or upgrade.",
            type: "warning",
            isVisible: true,
          });
        }
        return;
      }
    } catch (error) {
      console.error(`Video generation error for task ${taskId}:`, error);
      
      try {
        setGenerationError({
          message:
            (error && error.message) ||
            "Failed to start video generation. Please try again.",
          retryTask: task,
        });
        try {
          if (onVideoGenerationProgressUpdate) {
            onVideoGenerationProgressUpdate(tempGenerationId, 0, "failed");
          }
          if (onVideoGenerationFailed) {
            onVideoGenerationFailed(tempGenerationId, (error && error.message) || "Generation failed");
          }
          try {
            const key = 'failedGenerationIds';
            const raw = localStorage.getItem(key);
            const arr = raw ? JSON.parse(raw) : [];
            if (Array.isArray(arr)) {
              if (!arr.includes(tempGenerationId)) arr.push(tempGenerationId);
              localStorage.setItem(key, JSON.stringify(arr));
            } else {
              localStorage.setItem(key, JSON.stringify([tempGenerationId]));
            }
          } catch (_) {}
        } catch (_) {}
      } catch (_) {}
      
      if (String(error?.message || "").includes("Generation limit exceeded")) {
        if (onShowToast) {
          onShowToast({
            message:
              "Generation limit exceeded. Please wait for reset or upgrade.",
            type: "warning",
            isVisible: true,
          });
        }
        return;
      }
      if (onShowToast) {
        onShowToast({
          message: `Failed to generate video: ${error.message}`,
          type: "error",
          isVisible: true,
        });
      }
    } finally {
      try {
        const currentStored = loadQueueFromStorage();
        if (currentStored && currentStored.length > 0) {
          const restStored = currentStored.filter(
            (t) => t.clientTaskId !== task?.clientTaskId
          );
          persistQueueToStorage(restStored);
          setGenerationQueue(restStored);
        }
      } catch (_) {
        setGenerationQueue((prev) => {
          const rest = (prev || []).filter(
            (t) => t.clientTaskId !== task?.clientTaskId
          );
          persistQueueToStorage(rest || []);
          return rest || [];
        });
      }
      
      clearActiveGeneration(task?.clientTaskId);
      setActiveGenerationCount((c) => Math.max(0, c - 1));
    }
  };


  const loadRecentPrompts = async () => {
    try {
      setRecentLoading(true);
      const response = await videoService.getRecentPrompts();
      if (response.success) {
        setRecentPrompts(response.prompts);
      }
    } catch (error) {
      console.error("Error loading recent prompts:", error);
    } finally {
      setRecentLoading(false);
    }
  };

  // Close Recent panel when clicking outside
  useEffect(() => {
    if (!showRecentModal) return;
    const handleClickOutside = (e) => {
      if (
        recentPanelRef.current &&
        !recentPanelRef.current.contains(e.target)
      ) {
        setShowRecentModal(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showRecentModal]);

  const clearRecentOnly = async () => {
    try {
      await videoService.clearRecentPrompts();
      setRecentPrompts([]);
    } catch (_) {}
  };

  const deleteRecentPrompt = async (id) => {
    if (!id) return;
    try {
      if (videoService.deleteRecentPrompt) {
        await videoService.deleteRecentPrompt(id);
      } else {
        // Fallback: if API not available, filter locally
      }
      setRecentPrompts((prev) => prev.filter((p) => p.id !== id));
    } catch (_) {}
  };

  const [recentPanelStyle, setRecentPanelStyle] = useState({
    left: 0,
    width: 0,
  });
  useEffect(() => {
    const updatePanel = () => {
      if (!promptSectionRef.current) return;
      const rect = promptSectionRef.current.getBoundingClientRect();
      setRecentPanelStyle({
        left: rect.left + window.scrollX,
        width: rect.width,
      });
    };
    updatePanel();
    window.addEventListener("resize", updatePanel);
    window.addEventListener("scroll", updatePanel, true);
    return () => {
      window.removeEventListener("resize", updatePanel);
      window.removeEventListener("scroll", updatePanel, true);
    };
  }, [showRecentModal]);

  // Generate prompt from image using GPT
  const generatePromptFromImage = async (image) => {
    setIsGeneratingImagePrompt(true);
    try {
      let enhancedPrompt = "";
      if (image.source === "imageTab" && image.prompt) {
        enhancedPrompt = `This image was generated using the prompt: "${image.prompt}". Please create a video prompt that expands on this concept and brings it to life with movement, camera work, and cinematic elements.`;
      }

      const response = await videoService.generateImagePrompt(
        image.url,
        enhancedPrompt
      );

      if (response.success) {
        const generatedPrompt = response.prompt;
        setUserPrompt((prev) => {
          const newPrompt = prev
            ? `${prev}\n\n${generatedPrompt}`
            : generatedPrompt;
          return newPrompt;
        });

        setReferenceImages((prev) =>
          prev.map((img) =>
            img.id === image.id
              ? { ...img, generatedPrompt: generatedPrompt }
              : img
          )
        );
      } else {
        console.error("API returned success: false:", response);
      }
    } catch (error) {
      console.error("Error generating prompt from image:", error);
      // Don't auto-generate fallback prompts - let user enter their own
    } finally {
      setIsGeneratingImagePrompt(false);
    }
  };

  // Handle file upload
  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;
    const currentImageCount = referenceImages.length;
    const newImageCount = currentImageCount + files.length;
    const effectiveMaxImages = maxImages > 0 ? maxImages : 3;

    if (newImageCount > effectiveMaxImages) {
      setRefineError({
        message: `Maximum ${effectiveMaxImages} image${
          effectiveMaxImages !== 1 ? "s" : ""
        } allowed for this model. You currently have ${currentImageCount} image${
          currentImageCount !== 1 ? "s" : ""
        } and trying to add ${files.length} more.`,
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    try {
      setIsUploading(true);
      setSelectedVideoModel("none");
      const uploadPromises = files.map(async (file) => {
        const result = await videoService.uploadImage(file);
        return {
          id: result.id || Date.now().toString(),
          url: result.url,
          name: file.name,
          size: file.size,
          source: "upload",
        };
      });

      const uploadedImages = await Promise.all(uploadPromises);
      setReferenceImages((prev) => {
        const newImages = [...uploadedImages, ...prev];
        return newImages;
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Error uploading images:", error);
      setRefineError({ message: "Failed to upload image. Please try again." });
    } finally {
      setIsUploading(false);
    }
  };

  // Remove image
  const removeImage = (imageId) => {
    setReferenceImages((prev) => {
      const imageToRemove = prev.find((img) => img.id === imageId);
      if (imageToRemove && imageToRemove.isLocalUrl) {
        URL.revokeObjectURL(imageToRemove.url);
      }
      return prev.filter((img) => img.id !== imageId);
    });
    if (selectedReferenceImage && selectedReferenceImage.id === imageId) {
      setSelectedReferenceImage(null);
    }
  };

  const handleLLMSelection = (llmKey, isSelected) => {
    if (llmKey === "none") {
      if (isSelected) {
        const categoryModels =
          llmModelCards
            .find((card) => card.versions.some((v) => v.key === "none"))
            ?.versions.filter((v) => v.key !== "none")
            .map((v) => v.key) || [];

        setSelectedLLMs((prev) =>
          prev.filter((llm) => !categoryModels.includes(llm))
        );
      }
      return;
    }

    if (isSelected) {
      const categoryCard = llmModelCards.find((card) =>
        card.versions.some((v) => v.key === llmKey)
      );
      if (categoryCard) {
        const categoryModels = categoryCard.versions.map((v) => v.key);
        setSelectedLLMs((prev) => {
          const filtered = prev.filter((llm) => !categoryModels.includes(llm));
          return [...filtered, llmKey];
        });
        return;
      }
    }

    setSelectedLLMs((prev) =>
      isSelected ? [...prev, llmKey] : prev.filter((llm) => llm !== llmKey)
    );
  };

  // Toggle dropdown
  const toggleDropdown = (modelKey) => {
    setOpenDropdowns((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(modelKey)) {
        newSet.delete(modelKey);
      } else {
        newSet.clear();
        newSet.add(modelKey);
      }
      return newSet;
    });
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openDropdowns.size > 0) {
        const dropdowns = document.querySelectorAll("[data-dropdown]");
        let clickedInside = false;

        dropdowns.forEach((dropdown) => {
          if (dropdown.contains(event.target)) {
            clickedInside = true;
          }
        });

        if (!clickedInside) {
          setOpenDropdowns(new Set());
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openDropdowns]);

  // Debug useEffect to monitor state changes
  useEffect(() => {}, [
    dropdownSelections,
    selectedLLMs,
    selectedPromptsForGeneration,
  ]);

  // Add keyboard shortcuts for undo/redo
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey) {
        if (event.key === "z" || event.key === "Z") {
          event.preventDefault();

          if (event.shiftKey) {
            if (currentHistoryIndex < promptHistory.length - 1) {
              redo();
            }
          } else {
            if (currentHistoryIndex > 0) {
              undo();
            }
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentHistoryIndex, promptHistory.length]);

  const handleVersionSelect = (modelKey, versionKey) => {
    const dropdownIndex = parseInt(modelKey.split("-").pop());
    setDropdownSelections((prev) => {
      const newSelections = {
        ...prev,
        [dropdownIndex]: versionKey,
      };
      return newSelections;
    });

    // Update selectedLLMs separately
    setSelectedLLMs((prev) => {
      const newSelection = [...prev];
      const previousSelection = dropdownSelections[dropdownIndex];
      if (previousSelection !== "none") {
        const index = newSelection.indexOf(previousSelection);
        if (index > -1) {
          newSelection.splice(index, 1);
        }
      }
      if (versionKey !== "none" && !newSelection.includes(versionKey)) {
        newSelection.push(versionKey);
      }
      return newSelection;
    });

    // Close the dropdown
    setOpenDropdowns((prev) => {
      const newSet = new Set(prev);
      newSet.delete(modelKey);
      return newSet;
    });
  };

  const getSelectedVersionForModel = (modelCard, dropdownIndex) => {
    let selectedModelKey = dropdownSelections[dropdownIndex] || "none";

    if (
      (!selectedModelKey || selectedModelKey === "none") &&
      modelCard &&
      Array.isArray(modelCard.versions)
    ) {
      const inferred = modelCard.versions.find((v) =>
        Boolean(refinedPrompts?.[`${v.key}-${dropdownIndex}`])
      );
      if (inferred) {
        selectedModelKey = inferred.key;
      }
    }

    // Find the version object for the selected model
    const selectedVersion = modelCard.versions.find(
      (version) => version.key === selectedModelKey
    );

    // Return the selected version or "None" as fallback
    return (
      selectedVersion ||
      modelCard.versions.find((version) => version.key === "none") ||
      modelCard.versions[0]
    );
  };

  // Handle prompt selection/deselection
  const handlePromptSelection = (promptKey) => {
    setSelectedPromptsForGeneration((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(promptKey)) {
        newSet.delete(promptKey);
      } else {
        if (newSet.size < 6) {
          newSet.add(promptKey);
        } else {
          alert("Maximum 6 prompts can be selected");
          return prev;
        }
      }
      return newSet;
    });
  };

  // Update parent state when local state changes
  useEffect(() => {
    if (setSelectedPromptsForGeneration) {
      setSelectedPromptsForGeneration(selectedPromptsForGeneration);
    }
  }, [selectedPromptsForGeneration, setSelectedPromptsForGeneration]);

  // Refine prompt
  const handleRefinePrompt = async () => {
    // Get all selected models from dropdown selections (including duplicates)
    const selectedModels = [];
    for (let i = 0; i < 5; i++) {
      if (dropdownSelections[i] !== "none") {
        selectedModels.push({
          modelKey: dropdownSelections[i],
          cardIndex: i,
        });
      }
    }

    if (!userPrompt.trim() || selectedModels.length === 0) return;

    // Ensure system prompt is available
    if (!systemPrompt.trim()) {
      console.warn("No system prompt available, using fallback");
      // This should not happen as we set a default, but just in case
      const fallbackPrompt = `You are an expert video prompt engineer specializing in AI video generation. Your task is to enhance and refine user prompts to create better video generation prompts for AI video models like Runway, Pika Labs, and similar services.

IMPORTANT: You are NOT creating images or videos. You are ONLY enhancing text prompts that will be used by AI video generation models.

Your goal is to:
1. Expand and enrich the user's video description
2. Add cinematic details, camera movements, and visual elements
3. Include technical specifications for video generation
4. Maintain the original intent while making it more detailed and actionable

Guidelines for enhancement:
- Add specific camera movements (pan, zoom, tilt, tracking shots, etc.)
- Include lighting details (golden hour, dramatic lighting, soft lighting, etc.)
- Specify visual style and mood (cinematic, documentary, artistic, etc.)
- Add environmental details (weather, time of day, atmosphere)
- Include character actions and movements if applicable
- Specify color grading and visual effects
- Add sound/music suggestions if relevant
- Keep the enhanced prompt under 500 words

Remember: Focus on creating detailed, cinematic video descriptions that AI video generation models can interpret and execute effectively.`;

      setSystemPrompt(fallbackPrompt);
      setSelectedSystemPromptName("Fallback System Prompt");
    }

    setIsRefining(true);
    setRefineError(null);
    setFailedPrompts(new Set());

    try {
      // Prepare counters and per-call promises that update UI incrementally
      const totalCount = selectedModels.length;
      let successCount = 0;
      const failedKeys = new Set();
      let limitExceeded = false;
      const stagedRefined = {}; // collect results; commit only if no limit exceeded

      // Don't mutate UI yet; only stage original reference and commit later

      const perModelPromises = selectedModels.map(({ modelKey, cardIndex }) => {
        const uniqueKey = `${modelKey}-${cardIndex}`;
        return videoService
          .refinePrompt(userPrompt, systemPrompt, [modelKey])
          .then((response) => {
            if (!response.success) {
              const errMsg = String(response.error || "Refine failed");
              if (errMsg.includes("Generation limit exceeded")) {
                limitExceeded = true;
              }
              failedKeys.add(uniqueKey);
              return;
            }
            if (response.refinedPrompts && response.refinedPrompts[modelKey]) {
              const promptData = response.refinedPrompts[modelKey];
              // Stage result; commit after all settle if no limit exceeded
              stagedRefined[uniqueKey] = {
                refinedPrompt: promptData.refinedPrompt,
                model: promptData.model,
                provider: promptData.provider,
                timestamp: promptData.timestamp,
              };
              successCount += 1;
            } else {
              failedKeys.add(uniqueKey);
            }
          })
          .catch((err) => {
            console.error(
              `Error for model ${modelKey} in card ${cardIndex}:`,
              err
            );
            if (
              String(err?.message || "").includes("Generation limit exceeded")
            ) {
              limitExceeded = true;
            }
            failedKeys.add(uniqueKey);
          });
      });

      // Wait for all to settle while UI updates incrementally
      await Promise.allSettled(perModelPromises);

      if (limitExceeded) {
        setRefineError({
          message:
            "Generation limit exceeded. Please wait for reset or upgrade.",
        });
        if (onShowToast) {
          onShowToast({
            message:
              "Generation limit exceeded. Please wait for reset or upgrade.",
            type: "warning",
            isVisible: true,
          });
        }
        return;
      }

      // Commit staged results now that we know quota not exceeded
      if (successCount > 0) {
        setRefinedPrompts((prev) => ({
          ...prev,
          originalPrompt: userPrompt,
          ...stagedRefined,
        }));
        // Successful refine: disable until user edits text again
        setEditedSinceRefine(false);
      }

      setGenerationId("refined");
      setOriginalPromptForGeneration(userPrompt);
      setOriginalUserInput(userPrompt); // Store the original user input
      setSelectedPromptsForGeneration(new Set());
      setExcludedPrompts(new Set());
      setHasRefinedOnce(true);

      if (failedKeys.size > 0) {
        setFailedPrompts(failedKeys);
      }

      if (onShowToast) {
        if (successCount > 0) {
          onShowToast({
            message: `Successfully refined ${successCount} prompt${
              successCount > 1 ? "s" : ""
            }!`,
            type: "success",
            isVisible: true,
          });
        } else {
          onShowToast({
            message: `Failed to refine prompts. Please try again.`,
            type: "error",
            isVisible: true,
          });
        }
      }
    } catch (error) {
      console.error("Error in refine prompt process:", error);

      // Mark all selected models as failed
      const allFailedKeys = new Set();
      selectedModels.forEach(({ modelKey, cardIndex }) => {
        allFailedKeys.add(`${modelKey}-${cardIndex}`);
      });
      setFailedPrompts(allFailedKeys);

      const isLimit = String(error?.message || "").includes(
        "Generation limit exceeded"
      );
      setRefineError({
        message: isLimit
          ? "Generation limit exceeded. Please wait for reset or upgrade."
          : "Failed to refine prompts",
        isTimeoutError: false,
        retryable: !isLimit,
      });

      if (onShowToast) {
        onShowToast({
          message: isLimit
            ? "Generation limit exceeded. Please wait for reset or upgrade."
            : `Failed to refine prompts: ${error.message}`,
          type: isLimit ? "warning" : "error",
          isVisible: true,
        });
      }
    } finally {
      setIsRefining(false);
    }
  };

  // Generate video
  const handleGenerateVideo = async () => {
    // Prevent rapid double-clicks for 1.5s
    const now = Date.now();
    if (now - clickLockRef.current < 1500) {
      return;
    }
    clickLockRef.current = now;
    const hasImages = referenceImages.length > 0;
    const hasRefinedPrompts = selectedPromptsForGeneration.size > 0;
    const hasValidPrompt = userPrompt.trim().length > 0;

    // 🚨 FIX: Alert the user instead of silently failing, and do not increment queue!
    if (!selectedVideoModel || selectedVideoModel === "none") {
      if (onShowToast) {
        onShowToast({
          message: "Please select a Video Model from the dropdown at the top right before generating.",
          type: "warning",
          isVisible: true,
        });
      } else {
        alert("Please select a Video Model from the dropdown at the top right before generating.");
      }
      return; 
    }

    setIsGenerating(true);
    setIsSubmitting(false);
    setActiveGenerationCount((c) => c + 1);
    setShowViewProgressCTA(true);

    // Prepare prompts to use
    const promptsToUse = [];

    if (hasRefinedPrompts) {
      // Use only the selected refined prompts (text-to-video mode)
      selectedPromptsForGeneration.forEach((promptKey) => {
        if (promptKey === "originalPrompt") {
          promptsToUse.push(userPrompt);
        } else {
          const refinedPrompt = refinedPrompts[promptKey]?.refinedPrompt;
          if (refinedPrompt) {
            promptsToUse.push(refinedPrompt);
          }
        }
      });
    } else if (hasImages) {
      // For image-to-video: only use user prompt if it exists
      if (hasValidPrompt) {
        promptsToUse.push(userPrompt);
      } else {
        // If no user prompt, use a default prompt for image-to-video
        promptsToUse.push(
          "Transform this image into a video with smooth motion and cinematic effects"
        );
      }
    } else {
      // Fallback: if neither refined prompts nor images, but generation is allowed
      if (hasValidPrompt) {
        promptsToUse.push(userPrompt);
      }
    }

    // Per-video generation limit check: each output counts as 1 generation
    // Skip generation limit check for admin users
    const isAdmin = user?.adminFlag === "1" || user?.adminFlag === 1 || user?.isAdmin === true;
    
    if (!isAdmin) {
      try {
        const totalRequested = promptsToUse.length > 0 ? promptsToUse.length : 1;
        const genLimit = Number(user?.genLimit) || 0;
        const usedGenerations = Number(user?.usedGenerations) || 0;
        const remaining =
          genLimit > 0 ? Math.max(genLimit - usedGenerations, 0) : Infinity;
        if (genLimit > 0 && totalRequested > remaining) {
        if (remaining <= 0) {
          setIsGenerating(false);
          if (onShowToast) {
            onShowToast({
              message:
                "Generation limit reached. Please upgrade or wait for reset.",
              type: "warning",
              isVisible: true,
            });
          }
          return;
        }
        // Reduce to remaining
        if (promptsToUse.length > 0) {
          promptsToUse.splice(remaining);
        }
        if (onShowToast) {
          onShowToast({
            message: `Requested ${totalRequested} videos, but only ${remaining} remaining. Adjusted request.`,
            type: "info",
            isVisible: true,
          });
        }
      }
    } catch (_) {}
    } else {
    }

    try {
      if (promptsToUse.length === 0) {
        console.error("No prompts to use for generation");
        return;
      }

      // Ensure we only have the correct number of prompts
      // Ensure we only have the correct number of prompts
      if (promptsToUse.length > 1 && hasImages && !hasRefinedPrompts) {
        console.warn(
          "Image-to-video mode should only use one prompt, but found multiple. Using only the first one."
        );
        promptsToUse.splice(1); // Remove all but the first prompt
      }
      const chosenVideoModel = selectedVideoModel;
      const effectivePrompts =
        promptsToUse && promptsToUse.length > 0
          ? [...promptsToUse]
          : selectedPromptsForGeneration &&
            selectedPromptsForGeneration.size > 0
          ? Array.from(selectedPromptsForGeneration).map((key) =>
              key === "originalPrompt"
                ? userPrompt
                : refinedPrompts[key]?.refinedPrompt || userPrompt
            )
          : [userPrompt];

      const payload = {
        mode: "direct",
        videoModel: chosenVideoModel,
        selectedPrompts: effectivePrompts,
        referenceImages: referenceImages.map((img) => img.url),
      };
      // Cheap duplicate-enqueue guard (same payload within 1 second)
      try {
        const payloadHash = JSON.stringify(payload);
        const nowTs = Date.now();
        if (
          lastEnqueueRef.current.hash === payloadHash &&
          nowTs - lastEnqueueRef.current.at < 1000
        ) {
          console.warn("Skipped duplicate enqueue with identical payload");
          return;
        }
        lastEnqueueRef.current = { hash: payloadHash, at: nowTs };
      } catch (_) {}
      
      // Create a unique idempotency key for the entire batch
      const idempotencyKey = (() => {
        try {
          const base = JSON.stringify(payload);
          const timestamp = Date.now();
          const random = Math.random().toString(36).slice(2, 10);
          return `batch-${timestamp}-${random}-${btoa(
            unescape(encodeURIComponent(base))
          ).slice(0, 16)}`;
        } catch (_) {
          return `batch-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        }
      })();

      const batchTask = {
        clientTaskId: `batch-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
        payload: payload, // Full batch payload with all prompts
        idempotencyKey,
        // Snapshot the original user input (not the refined prompt)
        userPromptSnapshot: originalUserInput || userPrompt, // Use stored original user input if available
        promptsToUse: promptsToUse, // All prompts for this batch
        selectedLLMsSnapshot: [...selectedLLMs],
        selectedVideoModel: chosenVideoModel,
        referenceImages: [...referenceImages],
      };
      
      // Debug: log the exact task payload being enqueued
      try {
      } catch (_) {}
      setGenerationQueue((prev) => {
        const next = [...prev, batchTask]; // Add single batch task to the queue
        persistQueueToStorage(next);
        return next;
      });
      // Attempt processing immediately (guarded by lock)
      // Schedule to avoid any synchronous race with state/refs
      setTimeout(() => {
        processQueueIfIdle.current && processQueueIfIdle.current();
      }, 0);

      // Success/UI feedback about submission; actual backend call happens in queue processor
      const response = { success: true, errors: [] };
      if (response.success) {
        if (response.errors && response.errors.length > 0 && onShowToast) {
          onShowToast({
            message: "Failed to generate videos. Please try again.",
            type: "error",
            isVisible: true,
          });
        }
      }

      // Reset selected video model to none after generation
      setSelectedVideoModel("none");
    } catch (error) {
      console.error("Video generation enqueue error:", error);

      // Show appropriate error message based on error type
      let errorMessage = "Failed to generate video. Please try again.";

      if (error.message?.includes("WaveSpeed API Error")) {
        if (error.message.includes("product not found")) {
          errorMessage =
            "The selected video model is currently unavailable. Please try a different model.";
        } else if (error.message.includes("Insufficient credits")) {
          errorMessage =
            "Insufficient credits for video generation. Please check your account.";
        } else {
          errorMessage =
            "Video generation service is temporarily unavailable. Please try again later.";
        }
      } else if (error.message?.includes("timeout")) {
        errorMessage = "Request timed out. Please try again.";
      } else if (error.message?.includes("network")) {
        errorMessage =
          "Network error. Please check your connection and try again.";
      }

      // Show toast if available, otherwise fallback to alert
      if (onShowToast) {
        onShowToast({
          message: errorMessage,
          type: "error",
          isVisible: true,
        });
      } else {
        alert(errorMessage);
      }
    } finally {
      setIsGenerating(false);
      // Do not mark as completed here; queue processor will decrement when done
    }
  };

  // History management
  const addToHistory = (prompt) => {
    setPromptHistory((prev) => {
      const newHistory = [...prev, prompt];
      if (newHistory.length > 50) newHistory.shift();
      setCurrentHistoryIndex(newHistory.length - 1); // Fix: should be length - 1 for 0-based index

      return newHistory;
    });
  };

  const undo = () => {
    if (currentHistoryIndex > 0) {
      const newIndex = currentHistoryIndex - 1;
      setCurrentHistoryIndex(newIndex);
      setIsUndoRedoOperation(true);
      setLastUserPrompt(promptHistory[newIndex]); // Update lastUserPrompt to prevent re-adding to history
      setUserPrompt(promptHistory[newIndex]);

      // Visual feedback for undo action
      // if (onShowToast) {
      //   onShowToast({
      //     message: 'Undo: Restored previous prompt',
      //     type: 'info',
      //     isVisible: true
      //   });
      // }
    } else {
    }
  };

  const redo = () => {
    if (currentHistoryIndex < promptHistory.length - 1) {
      const newIndex = currentHistoryIndex + 1;
      setCurrentHistoryIndex(newIndex);
      setIsUndoRedoOperation(true);
      setLastUserPrompt(promptHistory[newIndex]); // Update lastUserPrompt to prevent re-adding to history
      setUserPrompt(promptHistory[newIndex]);

      // Visual feedback for redo action
      // if (onShowToast) {
      //   onShowToast({
      //     message: 'Redo: Restored next prompt',
      //     type: 'info',
      //     isVisible: true
      //   });
      // }
    } else {
      
    }
  };

  // Clear all
  const handleClearAll = async () => {
    try {
      await videoService.clearRecentPrompts();
    } catch (error) {
      console.error("Error clearing recent prompts:", error);
    }

    // Use context's clearSession for comprehensive reset
    if (clearSession) {
      clearSession();
    }

    // Clear local state
    setUserPrompt("");
    setRefinedPrompts({});
    setExcludedPrompts(new Set());
    setSelectedPromptsForGeneration(new Set());
    setReferenceImages([]);
    setSelectedLLMs([]);
    setDropdownSelections({
      0: "none",
      1: "none",
      2: "none",
      3: "none",
      4: "none",
    });
    setGenerationId(null);
    setOriginalPromptForGeneration("");
    setPromptHistory([]);
    setCurrentHistoryIndex(-1);
    setSelectedReferenceImage(null);
    setHasRefinedOnce(false);
    setRefineError(null);
    setFailedPrompts(new Set());
    setSelectedVideoModel("none");

    // Reset UI states
    setIsRefining(false);
    setIsGenerating(false);
    setCanRefine(false);
    setCanGenerate(false);
    setShowRecentModal(false);
    setShowSystemPromptModal(false);

    // Clear file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    // Force re-render
    setForceUpdate((prev) => prev + 1);
  };

  // Load recent prompt
  const loadRecentPrompt = (prompt) => {
    setUserPrompt(prompt.user_prompt);
    setShowRecentModal(false);
  };

  // Copy to clipboard
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  // Retry all failed prompts
  const handleRetryAllFailed = async () => {
    if (failedPrompts.size === 0) return;

    setIsRefining(true);
    try {
      const failedLLMs = Array.from(failedPrompts);
      const response = await videoService.refinePrompt(
        userPrompt,
        systemPrompt,
        failedLLMs
      );

      if (response.success) {
        // Process successful refined prompts
        if (response.refinedPrompts) {
          setRefinedPrompts((prev) => {
            const updated = { ...prev };
            Object.keys(response.refinedPrompts).forEach((llmKey) => {
              const promptData = response.refinedPrompts[llmKey];
              updated[llmKey] = {
                refinedPrompt: promptData.refinedPrompt,
                model: promptData.model,
                provider: promptData.provider,
                timestamp: promptData.timestamp,
              };
            });
            return updated;
          });
        }

        // Remove successfully retried prompts from failed list
        if (response.refinedPrompts) {
          setFailedPrompts((prev) => {
            const newSet = new Set(prev);
            Object.keys(response.refinedPrompts).forEach((llmKey) => {
              newSet.delete(llmKey);
            });
            return newSet;
          });
        }

        // Show result toast
        const successCount = Object.keys(response.refinedPrompts || {}).length;
        const totalFailed = failedLLMs.length;

        if (onShowToast) {
          onShowToast({
            message: `Retried ${successCount} out of ${totalFailed} failed prompts successfully.`,
            type: successCount > 0 ? "success" : "warning",
            isVisible: true,
          });
        }
      }
    } catch (error) {
      console.error("Error retrying all failed prompts:", error);
      if (onShowToast) {
        onShowToast({
          message: `Retry all failed: ${error.message}`,
          type: "error",
          isVisible: true,
        });
      }
    } finally {
      setIsRefining(false);
    }
  };

  // Retry failed prompt for specific LLM
  const handleRetryPrompt = async (uniqueKey) => {
    if (!userPrompt.trim() || !uniqueKey) return;

    // Extract the original llmKey from the unique key (remove the -index part)
    const llmKey = uniqueKey.split("-").slice(0, -1).join("-");
    const cardIndex = parseInt(uniqueKey.split("-").pop());

    setIsRefining(true);
    try {
      const response = await videoService.refinePrompt(
        userPrompt,
        systemPrompt,
        [llmKey]
      );

      if (
        response.success &&
        response.refinedPrompts &&
        response.refinedPrompts[llmKey]
      ) {
        const promptData = response.refinedPrompts[llmKey];
        setRefinedPrompts((prev) => ({
          ...prev,
          [uniqueKey]: {
            refinedPrompt: promptData.refinedPrompt,
            model: promptData.model,
            provider: promptData.provider,
            timestamp: promptData.timestamp,
          },
        }));

        // Remove from failed prompts
        setFailedPrompts((prev) => {
          const newSet = new Set(prev);
          newSet.delete(uniqueKey);
          return newSet;
        });

        // Show success toast
        if (onShowToast) {
          onShowToast({
            message: `Successfully retried prompt for ${promptData.model}`,
            type: "success",
            isVisible: true,
          });
        }
      } else if (response.errors && response.errors[llmKey]) {
        // Show specific error for this model
        if (onShowToast) {
          onShowToast({
            message: `Retry failed: ${response.errors[llmKey]}`,
            type: "error",
            isVisible: true,
          });
        }
      }
    } catch (error) {
      console.error(`Error retrying prompt for ${uniqueKey}:`, error);
      if (onShowToast) {
        onShowToast({
          message: `Retry failed: ${error.message}`,
          type: "error",
          isVisible: true,
        });
      }
    } finally {
      setIsRefining(false);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 py-4 sm:py-6 lg:py-8">
      {/* Prompt Refinement Grid */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white">
              Prompt Refinement
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3 sm:gap-4 lg:gap-5 mb-4 sm:mb-6 lg:mb-8">
          {/* Generate 5 identical dropdowns for LLM selection */}
          {Array.from({ length: 5 }, (_, index) => {
            const modelCard = llmModelCards[0]; // Use the single model card
            const selectedVersion = getSelectedVersionForModel(
              modelCard,
              index
            );
            const isDropdownOpen = openDropdowns.has(
              `${modelCard.key}-${index}`
            );

            return (
              <div
                key={`${modelCard.key}-${index}`}
                data-dropdown
                className={`bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-all duration-300 ${
                  selectedPromptsForGeneration.has(
                    `${selectedVersion.key}-${index}`
                  ) && selectedVersion.key !== "none"
                    ? "ring-2 ring-blue-500 border-blue-500"
                    : ""
                }`}
              >
                <div className="p-3 sm:p-4 relative">
                  {/* Header with model name and chevron */}
                  <div className="flex items-center justify-between mb-2 sm:mb-3">
                    <div className="flex items-center gap-1 sm:gap-2 flex-1 min-w-0">
                      <button
                        onClick={() => {
                          toggleDropdown(`${modelCard.key}-${index}`);
                        }}
                        className="text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition-colors duration-300 flex-shrink-0"
                        title="Select version"
                      >
                        {isDropdownOpen ? (
                          <ChevronUp className="w-3 h-3 sm:w-4 sm:h-4" />
                        ) : (
                          <ChevronDown className="w-3 h-3 sm:w-4 sm:h-4" />
                        )}
                      </button>
                      <h3 className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {selectedVersion.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                      {refinedPrompts[`${selectedVersion.key}-${index}`] && (
                        <button
                          onClick={() =>
                            copyToClipboard(
                              refinedPrompts[`${selectedVersion.key}-${index}`]
                                .refinedPrompt
                            )
                          }
                          className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300"
                          title="Copy to clipboard"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                      <input
                        type="checkbox"
                        checked={selectedPromptsForGeneration.has(
                          `${selectedVersion.key}-${index}`
                        )}
                        onChange={() => {
                          if (
                            selectedVersion.key !== "none" &&
                            refinedPrompts[`${selectedVersion.key}-${index}`]
                          ) {
                            handlePromptSelection(
                              `${selectedVersion.key}-${index}`
                            );
                          }
                        }}
                        disabled={
                          selectedVersion.key === "none" ||
                          !refinedPrompts[`${selectedVersion.key}-${index}`] ||
                          (!selectedPromptsForGeneration.has(
                            `${selectedVersion.key}-${index}`
                          ) &&
                            selectedPromptsForGeneration.size >= 6)
                        }
                        className={`w-3 h-3 sm:w-4 sm:h-4 text-blue-600 bg-gray-100 border-gray-300 focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600 rounded ${
                          selectedVersion.key === "none" ||
                          !refinedPrompts[`${selectedVersion.key}-${index}`] ||
                          (!selectedPromptsForGeneration.has(
                            `${selectedVersion.key}-${index}`
                          ) &&
                            selectedPromptsForGeneration.size >= 6)
                            ? "opacity-50 cursor-not-allowed"
                            : ""
                        }`}
                        title={
                          selectedVersion.key === "none" ||
                          !refinedPrompts[`${selectedVersion.key}-${index}`]
                            ? "No refined prompt available"
                            : !selectedPromptsForGeneration.has(
                                `${selectedVersion.key}-${index}`
                              ) && selectedPromptsForGeneration.size >= 6
                            ? "Maximum 6 prompts already selected"
                            : "Select this prompt for video generation"
                        }
                      />
                    </div>
                  </div>

                  <div className="border-b border-gray-200 dark:border-gray-700 mb-2 sm:mb-3"></div>

                  {/* Floating dropdown menu */}
                  {isDropdownOpen && (
                    <div
                      data-dropdown
                      className="absolute top-10 sm:top-12 left-0 w-48 sm:w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50 max-h-48 sm:max-h-64 overflow-y-auto"
                      style={{ zIndex: 1000 }}
                    >
                      {modelCard.versions.map((version) => (
                        <button
                          key={version.key}
                          onClick={() => {
                            handleVersionSelect(
                              `${modelCard.key}-${index}`,
                              version.key
                            );
                          }}
                          className={`w-full text-left px-2 sm:px-3 py-2 text-xs sm:text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200 ${
                            version.key === "none"
                              ? "text-gray-500 dark:text-gray-400"
                              : dropdownSelections[index] === version.key
                              ? "bg-blue-50 dark:bg-blue-900 text-blue-600 dark:text-blue-400 font-medium"
                              : "text-gray-700 dark:text-gray-300"
                          } ${
                            version.key === modelCard.versions[0].key
                              ? "rounded-t-lg"
                              : ""
                          } ${
                            version.key ===
                            modelCard.versions[modelCard.versions.length - 1]
                              .key
                              ? "rounded-b-lg"
                              : ""
                          }`}
                        >
                          <div className="font-medium truncate">
                            {version.name}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {version.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Content area */}
                  <div className="min-h-24 sm:min-h-32 lg:min-h-48 bg-gray-50 dark:bg-gray-700 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center relative overflow-hidden">
                    {selectedVersion.key === "none" ? (
                      <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm text-center px-2">
                        No model selected
                      </span>
                    ) : isRefining &&
                      dropdownSelections[index] === selectedVersion.key ? (
                      <div className="text-center">
                        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          Refining...
                        </div>
                      </div>
                    ) : failedPrompts.has(selectedVersion.key) ? (
                      <div className="w-full h-full p-4 text-center">
                        <div className="text-red-600 dark:text-red-400 text-sm mb-2 font-medium">
                          Failed to refine prompt
                        </div>
                        <div className="text-red-500 dark:text-red-400 text-xs mb-3 opacity-75">
                          {selectedVersion.name}
                        </div>
                        <button
                          onClick={() =>
                            handleRetryPrompt(`${selectedVersion.key}-${index}`)
                          }
                          disabled={isRefining}
                          className="flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900 text-red-600 dark:text-red-400 rounded-md text-xs hover:bg-red-200 dark:hover:bg-red-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mx-auto"
                        >
                          <RotateCw className="w-3 h-3" />
                          {isRefining ? "Retrying..." : "Retry"}
                        </button>
                      </div>
                    ) : refinedPrompts[`${selectedVersion.key}-${index}`] ? (
                      <div className="w-full h-full p-3">
                        <div className="text-sm text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 p-3 rounded-md max-h-32 overflow-y-auto">
                          {
                            refinedPrompts[`${selectedVersion.key}-${index}`]
                              .refinedPrompt
                          }
                        </div>
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-xs text-gray-500">
                            {selectedVersion.provider}
                          </span>
                          {selectedPromptsForGeneration.has(
                            `${selectedVersion.key}-${index}`
                          ) && (
                            <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                              Selected for generation
                            </span>
                          )}
                        </div>
                      </div>
                    ) : dropdownSelections[index] === selectedVersion.key ? (
                      <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm text-center px-2">
                        Click "Refine Prompt" to generate
                      </span>
                    ) : (
                      <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm text-center px-2">
                        Select to include in refinement
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Your Prompt Section - 6th card */}
          <div
            className={`bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors duration-300 ${
              selectedPromptsForGeneration.has("originalPrompt")
                ? "ring-2 ring-blue-500 border-blue-500"
                : ""
            }`}
          >
            <div className="p-3 sm:p-4 relative">
              {/* Header */}
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <div className="flex items-center gap-1 sm:gap-2 flex-1 min-w-0">
                  <h3 className="text-xs sm:text-sm font-medium text-gray-900 dark:text-white truncate">
                    Your Prompt
                  </h3>
                </div>
                <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={selectedPromptsForGeneration.has("originalPrompt")}
                    onChange={() => {
                      if (userPrompt.trim()) {
                        handlePromptSelection("originalPrompt");
                      }
                    }}
                    disabled={
                      !userPrompt.trim() ||
                      (!selectedPromptsForGeneration.has("originalPrompt") &&
                        selectedPromptsForGeneration.size >= 6)
                    }
                    className={`w-3 h-3 sm:w-4 sm:h-4 text-blue-600 bg-gray-100 border-gray-300 focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600 rounded ${
                      !userPrompt.trim() ||
                      (!selectedPromptsForGeneration.has("originalPrompt") &&
                        selectedPromptsForGeneration.size >= 6)
                        ? "opacity-50 cursor-not-allowed"
                        : ""
                    }`}
                    title={
                      !userPrompt.trim()
                        ? "No user prompt available"
                        : "Select your original prompt for video generation"
                    }
                  />
                </div>
              </div>

              <div className="border-b border-gray-200 dark:border-gray-600 mb-2 sm:mb-3"></div>

              {/* Content area */}
              <div className="min-h-24 sm:min-h-32 lg:min-h-48 bg-gray-50 dark:bg-gray-700 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center relative overflow-hidden">
                {!userPrompt.trim() ? (
                  <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm text-center px-2">
                    Enter a prompt in the text area below
                  </span>
                ) : (
                  <div className="w-full h-full p-3">
                    <div className="text-sm text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 p-3 rounded-md max-h-32 overflow-y-auto">
                      {userPrompt}
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-xs text-gray-500">
                        Original Prompt
                      </span>
                      {selectedPromptsForGeneration.has("originalPrompt") && (
                        <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                          Selected for generation
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      

      {/* User Prompt Section - Aligned like the image */}
      <div
        ref={promptSectionRef}
        className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 sm:p-6 transition-colors duration-300"
      >
        {/* Image-to-Video Info */}
        {referenceImages.length > 0 && (
          <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <p className="text-sm text-blue-800 dark:text-blue-200">
                <strong>Image-to-Video Mode:</strong> Uploaded images will be
                used as reference frames for video generation.
                {/* {maxImages > 1 ? ` This model supports up to ${maxImages} images.` : ' This model supports 1 image.'} */}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4">
          {/* Reference Images Section - Left side like the image */}
          <div className="flex flex-col items-start gap-2">
            {/* Multiple image thumbnails stacked vertically */}
            {referenceImages.length > 0 ? (
              <div className="flex flex-col gap-2">
                {referenceImages
                  .slice(0, imageSlotsToShow)
                  .map((image, index) => (
                    <div key={image.id} className="relative">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-2 border-gray-300 dark:border-gray-600 overflow-hidden relative group">
                        <img
                          src={image.url}
                          alt={`Reference image ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => removeImage(image.id)}
                          className="absolute inset-0 bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center"
                        >
                          <X className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    </div>
                  ))}
                {/* Show upload slots for remaining capacity */}
                {referenceImages.length < imageSlotsToShow &&
                  Array.from({
                    length: imageSlotsToShow - referenceImages.length,
                  }).map((_, index) => (
                    <button
                      key={`upload-slot-${index}`}
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className={`w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-2 border-dashed transition-all duration-300 flex items-center justify-center ${
                        isUploading
                          ? "border-gray-300 dark:border-gray-600 text-gray-400 cursor-not-allowed"
                          : "border-gray-300 dark:border-gray-600 text-gray-500 hover:border-blue-500 hover:text-blue-500"
                      }`}
                      title="Upload reference image"
                    >
                      <ImageIcon className="w-6 h-6" />
                    </button>
                  ))}
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={
                  isUploading || referenceImages.length >= imageSlotsToShow
                }
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-2 border-dashed transition-all duration-300 flex items-center justify-center ${
                  isUploading || referenceImages.length >= imageSlotsToShow
                    ? "border-gray-300 dark:border-gray-600 text-gray-400 cursor-not-allowed"
                    : "border-gray-300 dark:border-gray-600 text-gray-500 hover:border-blue-500 hover:text-blue-500"
                }`}
                title={
                  referenceImages.length >= imageSlotsToShow
                    ? `Maximum ${imageSlotsToShow} image${
                        imageSlotsToShow !== 1 ? "s" : ""
                      } reached`
                    : "Upload reference image for image-to-video models"
                }
              >
                {isUploading ? (
                  <div className="w-6 h-6 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
                ) : (
                  <ImageIcon className="w-6 h-6" />
                )}
              </button>
            )}
          </div>

          {/* Prompt Input Section - Right side like the image */}
          <div className="flex-1 min-w-0">
            {/* Tabs */}
            <div className="flex flex-wrap gap-4 mb-4">
              <button className="px-4 py-2 text-sm font-medium text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400">
                User Prompt
              </button>
              <button
                onClick={() => setShowSystemPromptModal(true)}
                className="px-4 py-2 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer flex items-center gap-2"
                title="Click to select or edit system prompt"
              >
                <span>System Prompt:</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {selectedSystemPromptName}
                </span>
                {/* <span className="text-xs text-gray-400">(Click to change)</span> */}
              </button>
            </div>

            {/* Prompt Input */}
            <div className="relative">
              <textarea
                key={`textarea-${forceUpdate}`} // Force re-render when clearing
                value={userPrompt}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setUserPrompt(nextValue);
                  // Any text edit should re-enable the Refine button
                  setEditedSinceRefine(true);

                  // For image-to-video: allow both images and prompts to coexist
                  // Only reset video model if no images are present
                  // Do this reset only once when transitioning from empty -> non-empty to avoid frequent re-renders
                  if (
                    userPrompt.trim().length === 0 &&
                    nextValue.trim().length > 0 &&
                    referenceImages.length === 0
                  ) {
                    // Reset selected video model to none when user adds prompt text (only for text-to-video)
                    setSelectedVideoModel("none");
                  }
                }}
                placeholder={
                  referenceImages.length > 0
                    ? "Describe how you want to animate or transform your uploaded image into a video (optional)..."
                    : "Describe a video and select your preferred LLMs to refine your prompt..."
                }
                className="w-full p-3 pr-32 sm:pr-40 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300 text-sm sm:text-base resize-none"
                rows={7}
                disabled={isRefining || isSubmitting}
              />

              {/* Control Buttons positioned in bottom-right corner of the textarea */}
              <div className="absolute bottom-3 right-3 flex flex-col gap-2">
                {/* Error message */}
                {refineError && (
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-2 text-xs text-red-600 dark:text-red-400 max-w-xs">
                    <div className="flex items-center gap-1 mb-1">
                      <X className="w-3 h-3" />
                      <span className="font-medium">Error</span>
                    </div>
                    <p className="text-xs">{refineError.message}</p>
                  </div>
                )}

                {/* Retry All Failed Button */}
                {failedPrompts.size > 0 && (
                  <button
                    onClick={handleRetryAllFailed}
                    disabled={isRefining}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all duration-300 text-sm bg-orange-600 hover:bg-orange-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    title={`Retry all ${failedPrompts.size} failed prompts`}
                  >
                    <RotateCw className="w-4 h-4" />
                    Retry All Failed ({failedPrompts.size})
                  </button>
                )}

                {/* Refine Button */}
                <button
                  onClick={handleRefinePrompt}
                  disabled={!canRefine || isRefining}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all duration-300 text-sm ${
                    canRefine && !isRefining
                      ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                      : "bg-gray-300 dark:bg-gray-600 text-gray-500 cursor-not-allowed"
                  }`}
                  title={
                    !canRefine
                      ? "Enter a prompt and select LLMs to enable refinement"
                      : "Refine your prompt using selected LLMs"
                  }
                >
                  {isRefining ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isRefining ? "Refining..." : "Refine Prompt"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Debug Panel - Remove this in production */}
      {/* {process.env.NODE_ENV === 'development' && (
        <div className="mb-4 p-3 bg-gray-100 dark:bg-gray-800 rounded text-xs">
          <div>History Length: {promptHistory.length}</div>
          <div>Current Index: {currentHistoryIndex}</div>
          <div>Can Undo: {currentHistoryIndex > 0 ? 'Yes' : 'No'}</div>
          <div>Can Redo: {currentHistoryIndex < promptHistory.length - 1 ? 'Yes' : 'No'}</div>
          <div>History: {JSON.stringify(promptHistory.slice(-3))}</div>
        </div>
      )} */}

      {/* Additional Control Buttons */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mt-4 gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setShowRecentModal(true);
              if (recentPrompts.length === 0) {
                loadRecentPrompts();
              }
            }}
            className="flex items-center gap-1 px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors duration-200"
          >
            <Clock className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Recent</span>
          </button>

          {/* History position indicator */}
          {/* {promptHistory.length > 1 && (
            <div className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 rounded">
              <span>History:</span>
              <span className="font-mono">{currentHistoryIndex + 1}/{promptHistory.length}</span>
            </div>
          )} */}
          <button
            onClick={undo}
            disabled={currentHistoryIndex <= 0}
            className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 group relative"
            title={`Undo (${currentHistoryIndex}/${
              promptHistory.length - 1
            }) - Ctrl+Z`}
          >
            <RotateCcw className="w-3 h-3 sm:w-4 sm:h-4" />
            {/* Keyboard shortcut indicator */}
            <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none">
              Ctrl+Z
            </div>
          </button>
          <button
            onClick={redo}
            disabled={currentHistoryIndex >= promptHistory.length - 1}
            className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 group relative"
            title={`Redo (${currentHistoryIndex}/${
              promptHistory.length - 1
            }) - Ctrl+Shift+Z`}
          >
            <RotateCw className="w-3 h-3 sm:w-4 sm:h-4" />
            {/* Keyboard shortcut indicator */}
            <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none">
              Ctrl+Shift+Z
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <button
            onClick={handleClearAll}
            className="flex items-center gap-1 px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors duration-200"
          >
            <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Clear All</span>
          </button>

          <button
            onClick={() => {
              if (forceReloadState) {
                forceReloadState();
              }
              setForceUpdate((prev) => prev + 1);
            }}
            className="flex items-center gap-1 px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors duration-200"
            title="Reload state if experiencing glitches"
          >
            <RotateCw className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Reload State</span>
          </button>

          <button
            onClick={handleGenerateVideo}
            disabled={!canGenerate}
            className={`flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg font-medium transition-all duration-300 text-xs sm:text-sm ${
              canGenerate
                ? "bg-black hover:bg-gray-800 text-white"
                : "bg-gray-300 dark:bg-gray-600 text-gray-500 cursor-not-allowed"
            }`}
            title={
              !canGenerate
                ? referenceImages.length > 0 && selectedVideoModel === "none"
                  ? "Select a video model for image-to-video generation"
                  : !selectedVideoModel || selectedVideoModel === "none"
                  ? "Select a video model to generate videos"
                  : "Add images or refine prompts to generate videos"
                : "Generate videos with selected prompts and model"
            }
          >
            <Sparkles className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">
              {isSubmitting
                ? "Submitting..."
                : (() => {
                    const hasImages = referenceImages.length > 0;
                    const hasRefinedPrompts =
                      selectedPromptsForGeneration.size > 0;

                    if (hasImages && !hasRefinedPrompts) {
                      return `Generate Video (Image-to-Video)`;
                    } else if (hasRefinedPrompts) {
                      return `Generate Video (${selectedPromptsForGeneration.size} prompts)`;
                    } else {
                      return "Generate Video";
                    }
                  })()}
            </span>
            <span className="sm:hidden">
              {isSubmitting ? "Submitting..." : "Generate"}
            </span>
          </button>
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Enhanced Video Generation Notification */}
      {(isGenerating || showViewProgressCTA || !!generationError) && (
        <div className="fixed bottom-4 right-4 bg-gradient-to-r from-gray-900 to-black text-white px-6 py-4 rounded-xl shadow-2xl z-50 border border-gray-700 w-80">
          <div className="flex items-center space-x-3">
            {generationError ? (
              <div className="w-5 h-5 bg-red-500 rounded-full"></div>
            ) : isQueueProcessing ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <div className="w-2 h-2 bg-blue-300 rounded-full animate-pulse"></div>
            )}
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                {generationError ? (
                  <span className="text-sm font-semibold text-red-400">
                    Generation failed
                  </span>
                ) : isQueueProcessing ? (
                  <span className="text-sm font-semibold">
                    1 Generation In Progress
                  </span>
                ) : (
                  <span className="text-sm font-semibold">
                    Queued Submissions
                  </span>
                )}
                {!generationError && Math.max(
                  0,
                  generationQueue.length - (isQueueProcessing ? 1 : 0)
                ) > 0 && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-600/80">
                    {Math.max(
                      0,
                      generationQueue.length - (isQueueProcessing ? 1 : 0)
                    )}{" "}
                    queued
                  </span>
                )}
              </div>
              {generationError ? (
                <span className="text-xs text-red-300 break-words max-w-[280px]">
                  {generationError.message || "An error occurred while generating."}
                </span>
              ) : (
                <span className="text-xs text-gray-300">
                  Click below to view real-time progress
                </span>
              )}
            </div>
          </div>
          {generationError ? (
            <div className="mt-3">
              {generationError?.retryTask && (
                <button
                  onClick={() => {
                    try {
                      if (generationError?.retryTask) {
                        setGenerationQueue((prev) => {
                          const next = [...prev, generationError.retryTask];
                          persistQueueToStorage(next);
                          return next;
                        });
                        setTimeout(() => {
                          processQueueIfIdle.current && processQueueIfIdle.current();
                        }, 0);
                      }
                    } finally {
                      setGenerationError(null);
                    }
                  }}
                  className="w-full text-xs bg-white text-black hover:bg-gray-200 px-4 py-2 rounded-lg transition-colors duration-200"
                >
                  Retry
                </button>
              )}
              <button
                onClick={() => setGenerationError(null)}
                className="mt-2 w-full text-xs bg-transparent border border-gray-700 hover:bg-gray-800 px-4 py-2 rounded-lg transition-colors duration-200"
              >
                Dismiss
              </button>
            </div>
          ) : (
            <button
              onClick={() => setActiveTab && setActiveTab("review")}
              className="mt-3 w-full text-xs bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
            >
              <div className="w-2 h-2 bg-blue-300 rounded-full animate-pulse"></div>
              <span>View Progress</span>
              {Math.max(0, generationQueue.length - (isQueueProcessing ? 1 : 0)) >
                0 && (
                <span className="ml-2 inline-flex items-center justify-center min-w-[18px] h-[18px] text-[10px] font-semibold bg-white text-blue-700 rounded-full px-1">
                  {Math.max(
                    0,
                    generationQueue.length - (isQueueProcessing ? 1 : 0)
                  )}
                </span>
              )}
            </button>
          )}
          {!generationError && (
            <button
              onClick={() => setShowViewProgressCTA(false)}
              className="mt-2 w-full text-xs bg-transparent border border-gray-700 hover:bg-gray-800 px-4 py-2 rounded-lg transition-colors duration-200"
              title="Hide this notification"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* System Prompt Modal */}
      <SystemPromptModal
        isOpen={showSystemPromptModal}
        onClose={() => setShowSystemPromptModal(false)}
        onSystemPromptSelect={(prompt) => {
          setSystemPrompt(prompt.content);
          setSelectedSystemPromptName(prompt.name);
          setSelectedSystemPromptId(prompt.id);
          setShowSystemPromptModal(false);
        }}
      />

      {/* Inline error is now rendered inside the bottom-right CTA; no modal */}

      {/* Recent Prompts Panel (non-modal) */}
      {showRecentModal && (
        <div className="fixed inset-0 z-40 pointer-events-none">
          <div
            className="absolute bottom-20 pointer-events-auto"
            ref={recentPanelRef}
            style={{
              left: recentPanelStyle.left,
              width: recentPanelStyle.width,
              maxWidth: "90vw",
            }}
          >
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Recent
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={clearRecentOnly}
                    className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                  >
                    Clear All
                  </button>
                  <button
                    onClick={() => setShowRecentModal(false)}
                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                    aria-label="Close recent prompts"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {recentLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <div className="w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200 dark:divide-gray-700">
                    {recentPrompts.map((prompt, index) => (
                      <div
                        key={index}
                        className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                      >
                        <button
                          onClick={() => loadRecentPrompt(prompt)}
                          className="flex-1 text-left"
                        >
                          <div className="text-sm text-gray-900 dark:text-gray-100 truncate">
                            {prompt.user_prompt}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(prompt.created_at).toLocaleString()}
                          </div>
                        </button>
                        <button
                          onClick={() => deleteRecentPrompt(prompt.id)}
                          className="text-gray-400 hover:text-red-500"
                          title="Remove from recent"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    {recentPrompts.length === 0 && (
                      <div className="px-4 py-10 text-center text-sm text-gray-500">
                        No recent prompts found
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoTab;