import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Plus,
  Download,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  AlertCircle,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  imageService,
  validatePrompt,
  validateSettings,
  FAL_AI_MODELS,
} from "../../services/imageService";
import ImagePreview from "../ImagePreview";
import LoadingSpinner from "../LoadingSpinner";
import { useImageSession } from "../../contexts/ImageSessionContext";
import { useAuth } from "../../contexts/AuthContext";

const ImageTab = ({ onImageSelected, onContinueToVideo, setActiveTab }) => {
  // Get session data from context
  const {
    imageResults: results,
    currentPrompt: prompt,
    selectedModel,
    selectedVersions,
    uploadedImage,
    updateImageResults: setResults,
    updateCurrentPrompt: setPrompt,
    updateSelectedModel: setSelectedModel,
    updateSelectedVersions: setSelectedVersions,
    updateUploadedImage: setUploadedImage,
    clearSession,
  } = useImageSession();

  const { user, refreshUserData, blockAndLogout } = useAuth();
  // Local state management
  const [isGenerating, setIsGenerating] = useState(false);
  const [referenceImage, setReferenceImage] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [downloadingImages, setDownloadingImages] = useState(new Set());
  const [clickedImage, setClickedImage] = useState(null);
  const [openDropdowns, setOpenDropdowns] = useState(new Set());
  const [useAsReference, setUseAsReference] = useState(false);
  const [isAutoGenerating, setIsAutoGenerating] = useState(false);
  const [isDescribingImage, setIsDescribingImage] = useState(false);

  // New state for multiple model selection and navigation
  const [selectedModels, setSelectedModels] = useState({}); // {modelCardKey: [modelKeys]}
  const [currentModelIndices, setCurrentModelIndices] = useState({}); // {modelCardKey: currentIndex}

  // Add keyboard navigation effect
  useEffect(() => {
    const handleKeyDown = (event) => {
      // Only handle arrow keys when not in input fields
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        
        // Find the currently focused model card (you can enhance this logic)
        const focusedCardKey = Object.keys(selectedModels).find(key => 
          selectedModels[key] && selectedModels[key].length > 0
        );
        
        if (focusedCardKey && selectedModels[focusedCardKey].length > 1) {
          const currentIndex = currentModelIndices[focusedCardKey] || 0;
          const totalModels = selectedModels[focusedCardKey].length;
          
          let newIndex;
          if (event.key === 'ArrowLeft') {
            newIndex = currentIndex > 0 ? currentIndex - 1 : totalModels - 1;
          } else {
            newIndex = currentIndex < totalModels - 1 ? currentIndex + 1 : 0;
          }
          
          setCurrentModelIndices(prev => ({
            ...prev,
            [focusedCardKey]: newIndex
          }));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedModels, currentModelIndices]);

  // All available models for dropdowns (filtered by allowlist if present)
  const allowedImageModelsSet = Array.isArray(user?.allowedImageModels) && user.allowedImageModels.length > 0
    ? new Set(user.allowedImageModels)
    : null;


  // Build model list from FAL_AI_MODELS to avoid label/engine drift
  const DISPLAY_MODEL_KEYS = [
    "none",
    "gemini-2-5-flash",
    "imagen-4-0-ultra",
    "gpt-image-1",
    "imagen-4-0-generate",
    "seedream-3",
    "seedream-4",
  ];

  const rawAllModels = DISPLAY_MODEL_KEYS.map((key) => {
    if (key === "none") {
      return { key: "none", name: "None", description: "No image generation for this model" };
    }
    const meta = FAL_AI_MODELS[key] || {};
    const endpoint = String(meta.endpoint || "");
    const engineNote = /flux-1/i.test(endpoint)
      ? "via FLUX.1 engine"
      : /qwen-image/i.test(endpoint)
      ? "via Qwen Image engine"
      : /imagen4/i.test(endpoint)
      ? "via Imagen 4 engine"
      : undefined;
    return {
      key,
      name: meta.name || key,
      description: meta.description || "",
      engineNote,
    };
  });

  const allModels = allowedImageModelsSet && !allowedImageModelsSet.has('All')
    ? rawAllModels.filter(m => m.key === 'none' || allowedImageModelsSet.has(m.name))
    : rawAllModels;


  // Model cards for display (6 boxes)
  const modelCards = [
    {
      key: "model-card-1",
      name: "Model Selection 1",
      description: "Select a high-quality image generation model.",
      icon: "⚡",
    },
    {
      key: "model-card-2",
      name: "Model Selection 2",
      description: "Select a high-quality image generation model.",
      icon: "🌟",
    },
    {
      key: "model-card-3",
      name: "Model Selection 3",
      description: "Select a high-quality image generation model.",
      icon: "🤖",
    },
    {
      key: "model-card-4",
      name: "Model Selection 4",
      description: "Select a high-quality image generation model.",
      icon: "🎨",
    },
    {
      key: "model-card-5",
      name: "Model Selection 5",
      description: "Select a high-quality image generation model.",
      icon: "🌊",
    },
    {
      key: "model-card-6",
      name: "Model Selection 6",
      description: "Select a high-quality image generation model.",
      icon: "⚙️",
    },
  ];

  // Get all model versions for API calls
  const allModelVersions = allModels;

  // Helper: unique result key per card+model
  const getResultKey = (cardKey, modelKey) => `${cardKey}::${modelKey}`;

  // Helper function to get current model for a card
  const getCurrentModelForCard = (modelCardKey) => {
    const models = selectedModels[modelCardKey] || [];
    const currentIndex = currentModelIndices[modelCardKey] || 0;
    if (models.length === 0) return allModels[0]; // Return "None" if no models selected
    return allModels.find(model => model.key === models[currentIndex]) || allModels[0];
  };

  // Helper function to get all selected models for a card
  const getSelectedModelsForCard = (modelCardKey) => {
    const models = selectedModels[modelCardKey] || [];
    return models.map(key => allModels.find(model => model.key === key)).filter(Boolean);
  };

  // Function to check if any models are selected (not "None")
  const hasSelectedModels = () => {
    return modelCards.some((modelCard) => {
      const models = selectedModels[modelCard.key] || [];
      return models.length > 0 && models.some(key => key !== "none");
    });
  };

  // Function to get count of selected models
  const getSelectedModelsCount = () => {
    return modelCards.reduce((count, modelCard) => {
      const models = selectedModels[modelCard.key] || [];
      return count + models.filter(key => key !== "none").length;
    }, 0);
  };

  // Mirror VideoTab: detect generation limit errors from various response shapes
  const didLimitExceed = (resOrErr) => {
    try {
      if (!resOrErr) return false;
      // Direct fields
      const txt = (
        String(resOrErr.error || "") + " " +
        String(resOrErr.message || "")
      ).toLowerCase();
      if (txt.includes("generation limit exceeded") || (txt.includes("limit") && txt.includes("exceed"))) return true;
      // HTTP-ish status codes
      const status = Number(resOrErr.status || resOrErr.statusCode);
      if (status === 429 || status === 403) return true;
      // Arrays of errors
      const errs = resOrErr.errors;
      if (Array.isArray(errs)) {
        return errs.some((e) => String(e || "").toLowerCase().includes("generation limit exceeded"));
      }
      // Nested map of errors
      if (errs && typeof errs === 'object') {
        return Object.values(errs).some((e) => String(e || "").toLowerCase().includes("generation limit exceeded"));
      }
    } catch (_) {}
    return false;
  };

  // Extract a human-readable backend error message from a response/error
  const extractErrorMessage = (resOrErr, fallback = 'Generation limit exceeded. Please wait for reset or upgrade.') => {
    try {
      if (!resOrErr) return fallback;
      const msg = String(resOrErr.error || resOrErr.message || '').trim();
      if (msg) return msg;
      if (Array.isArray(resOrErr.errors) && resOrErr.errors.length > 0) {
        const first = resOrErr.errors[0];
        const inner = typeof first === 'string' ? first : (first && first.error) || '';
        if (inner) return String(inner);
      }
    } catch (_) {}
    return fallback;
  };

  const getFirstLimitMessage = (arr) => {
    try {
      if (!Array.isArray(arr)) return null;
      for (const r of arr) {
        if (didLimitExceed(r)) return extractErrorMessage(r, 'Generation limit exceeded. Please wait for reset or upgrade.');
      }
    } catch (_) {}
    return null;
  };

  // Detect provider/API rate limit (HTTP 429 or explicit code/message)
  const isRateLimited = (resOrErr) => {
    try {
      if (!resOrErr) return false;
      const status = Number(resOrErr.status || resOrErr.statusCode);
      if (status === 429) return true;
      const code = String(resOrErr.code || '').toUpperCase();
      const msg = (
        String(resOrErr.error || '') + ' ' +
        String(resOrErr.message || '')
      ).toUpperCase();
      if (code.includes('RATE_LIMIT') || msg.includes('TOO MANY REQUESTS') || msg.includes('RATE LIMIT')) return true;
    } catch (_) {}
    return false;
  };


  // Auto-generate images for all model cards with their selected versions
  const handleAutoGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("Please enter a prompt first");
      return;
    }

    // Check if any models are selected
    if (!hasSelectedModels()) {
      toast.error("No models selected. Please select at least one model to generate images.");
      return;
    }

    // Block image generation if user has reached their generation limit (images don't count toward it)
    try {
      const isAdmin = user?.adminFlag === "1" || user?.adminFlag === 1 || user?.isAdmin === true;
      if (!isAdmin) {
        const genLimit = Number(user?.genLimit) || 0;
        const usedGenerations = Number(user?.usedGenerations ?? user?.todayGens) || 0;
        const isInactive = String(user?.status || '').toLowerCase() === 'inactive';
        if ((genLimit > 0 && usedGenerations >= genLimit) || isInactive) {
          toast.warning("Generation limit exceeded. Please wait for reset or upgrade.");
          return;
        }
      }
    } catch (_) {}

    setIsAutoGenerating(true);
    const defaultPrompt =
      prompt ||
      "A beautiful landscape with mountains and trees, photorealistic style";

    try {
      // Generate images for all selected models across all cards
      const generationPromises = [];
      let limitExceeded = false;
      
      modelCards.forEach((modelCard) => {
        const selectedModelsForCard = getSelectedModelsForCard(modelCard.key);
        selectedModelsForCard.forEach((model) => {
          if (model.key !== "none") {
            const actualModelKey = getActualModelKey(model.key);
        const falModel = FAL_AI_MODELS[actualModelKey];
        const settings = falModel?.defaultSettings || {};

            const promise = (async () => {
        try {
          // Prepare selected models information for database storage
          const selectedModelsInfo = {
            prompt: defaultPrompt,
            models: modelCards.map((card) => ({
              cardKey: card.key,
              cardName: card.name,
                    selectedModels: getSelectedModelsForCard(card.key).map(m => ({
                      key: m.key,
                      name: m.name
                    })),
            })),
            uploadedImage: uploadedImage
              ? {
                  name: uploadedImage.name,
                  hasImage: true,
                }
              : null,
          };

          // If we have an uploaded image, use image-to-image generation
          if (uploadedImage) {
            const response = await imageService.generateImage(
              defaultPrompt,
              actualModelKey,
              settings,
              false, // generateMultiple
              1, // count
              uploadedImage.preview, // Pass the reference image
              selectedModelsInfo // Pass selected models info
            );
            if (!response.success && (didLimitExceed(response))) {
              limitExceeded = true;
            }
            if(response.error === "Generation limit exceeded" ){
              toast.warning("limit exeeded")
            }
            return {
                    modelKey: model.key,
                    cardKey: modelCard.key,
              success: response.success,
              result: response.results,
              error: response.error,
              
            };
          }

          // Regular text-to-image generation (when no image is uploaded)
          const response = await imageService.generateImage(
            defaultPrompt,
            actualModelKey,
            settings,
            false, // generateMultiple
            1, // count
            null, // no reference image
            selectedModelsInfo // Pass selected models info
          );
          if (!response.success && (didLimitExceed(response))) {
            limitExceeded = true;
          }
           if(response.error === "Generation limit exceeded" ){
              toast.warning("limit exeeded")
            }
          return {
                  modelKey: model.key,
                  cardKey: modelCard.key,
            success: response.success,
            result: response.results,
            error: response.error,
          };
        } catch (error) {
                console.error(`Error generating for ${model.key}:`, error);
          if (didLimitExceed(error)) {
            limitExceeded = true;
          }
          return {
                  modelKey: model.key,
                  cardKey: modelCard.key,
            success: false,
            error: error.message,
          };
              }
            })();

            generationPromises.push(promise);
        }
        });
      });

      const responses = await Promise.all(generationPromises);

      // If limit exceeded anywhere, surface toast and abort updating results
      if (limitExceeded) {
        const msg = (responses.find(r => String(r?.error || '').toLowerCase().includes('generation limit exceeded'))?.error)
          || getFirstLimitMessage(responses)
          || 'Generation limit exceeded. Please wait for reset or upgrade.';
        // Show once and immediately block + logout (AuthContext triggers redirect)
        toast.dismiss();
        toast.error(msg, { position: 'top-right', autoClose: 5000 });
        try { blockAndLogout && blockAndLogout(msg); } catch (_) {}
        setIsAutoGenerating(false);
        return;
      }

      // Update results state (keyed per card+model)
      const newResults = { ...(results || {}) };
      responses.forEach((r) => {
        if (r && r.modelKey && r.cardKey) {
          newResults[getResultKey(r.cardKey, r.modelKey)] = r;
        }
      });

      setResults(newResults);

      // Surface accurate toast based on per-model outcomes
      const total = responses.length;
      const successCount = responses.filter((r) => r && r.success).length;
      
      // Tell NextGen dashboard exactly how many credits to deduct!
      if (successCount > 0) {
        window.parent.postMessage({
          type: 'EDEN_GENERATION_SUCCESS',
          cost: successCount * 10
        }, '*');
      }

      if (successCount === 0) {
        const lowerError = (responses.find(r => typeof r?.error === 'string' && r.error.trim().length > 0)?.error) || '';
        const hasLimit = responses.some((r) => didLimitExceed(r) || String(r?.error || '').toLowerCase().includes('generation limit exceeded'));
        if (hasLimit) {
          const msg = (responses.find(r => String(r?.error || '').toLowerCase().includes('generation limit exceeded'))?.error)
            || getFirstLimitMessage(responses)
            || 'Generation limit exceeded. Please wait for reset or upgrade.';
          toast.dismiss();
          toast.error(msg, { position: 'top-right', autoClose: 5000 });
          try { blockAndLogout && blockAndLogout(msg); } catch (_) {}
        } else if (responses.some((r) => isRateLimited(r))) {
          toast.warning('Too many requests, try again later');
        } else {
          // If backend provided any error string, show that exact message
          if (lowerError) {
            toast.error(lowerError, { position: 'top-right', autoClose: 5000 });
          } else {
            toast.error('Failed to generate images. Please try again.');
          }
        }
      } else if (successCount < total) {
        toast.success(`Generated ${successCount} out of ${total} images successfully`);
      } else {
        toast.success('Generated images for all selected models');
      }
    } catch (error) {
      console.error("Auto-generation error:", error);
      if (didLimitExceed(error)) {
        const msg = extractErrorMessage(error);
        toast.dismiss();
        toast.error(msg, { position: 'top-right', autoClose: 5000 });
        try { blockAndLogout && blockAndLogout(msg); } catch (_) {}
      } else {
        toast.error("Failed to generate some images");
      }
    } finally {
      setIsAutoGenerating(false);
    }
  };

  // Helper function to map model keys to actual API keys
  const getActualModelKey = (modelKey) => {
    // New high-quality models mapping
    switch (modelKey) {
      case "gemini-2-5-flash":
        return "gemini-2-5-flash";
      case "imagen-4-0-ultra":
        return "imagen-4-0-ultra";
      case "gpt-image-1":
        return "gpt-image-1";
      case "imagen-4-0-generate":
        return "imagen-4-0-generate";
      case "seedream-3":
        return "seedream-3";
      case "seedream-4":
        return "seedream-4";
      case "flux-1-kontext-pro":
        return "flux-1-kontext-pro";
      case "qwen-image":
        return "qwen-image";
      default:
        return modelKey; // Identity fallback to avoid misrouting
    }
  };



  const toggleDropdown = (modelKey) => {
    setOpenDropdowns((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(modelKey)) {
        newSet.delete(modelKey);
      } else {
        newSet.add(modelKey);
      }
      return newSet;
    });
  };

  const handleModelSelect = (modelCardKey, modelKey) => {
    setSelectedModels(prev => {
      const currentModels = prev[modelCardKey] || [];
      
      // If clicking on an already selected model, deselect it
      if (currentModels.includes(modelKey)) {
        const newModels = currentModels.filter(key => key !== modelKey);
        if (newModels.length === 0) {
        const newState = { ...prev };
          delete newState[modelCardKey];
        return newState;
        }
        return { ...prev, [modelCardKey]: newModels };
      }
      
      // Add the new model to the selection
      const newModels = [...currentModels, modelKey];
      return { ...prev, [modelCardKey]: newModels };
    });
    
    // Update current index if this is the first model selected
    if (!selectedModels[modelCardKey] || selectedModels[modelCardKey].length === 0) {
      setCurrentModelIndices(prev => ({
        ...prev,
        [modelCardKey]: 0
      }));
    }
    
    setOpenDropdowns((prev) => {
      const newSet = new Set(prev);
      newSet.delete(modelCardKey);
      return newSet;
    });
  };

  const handleGenerate = async () => {
    // Validation
    const promptValidation = validatePrompt(prompt);
    if (!promptValidation.valid) {
      toast.error(promptValidation.error);
      return;
    }

    // Check if any models are selected
    if (!hasSelectedModels()) {
      toast.error("No models selected. Please select at least one model to generate images.");
      return;
    }

    // Block image generation if user has reached their generation limit (images don't count toward it)
    try {
      const isAdmin = user?.adminFlag === "1" || user?.adminFlag === 1 || user?.isAdmin === true;
      if (!isAdmin) {
        const genLimit = Number(user?.genLimit) || 0;
        const usedGenerations = Number(user?.usedGenerations ?? user?.todayGens) || 0;
        const isInactive = String(user?.status || '').toLowerCase() === 'inactive';
        if ((genLimit > 0 && usedGenerations >= genLimit) || isInactive) {
          toast.warning("Generation limit exceeded. Please wait for reset or upgrade.");
          return;
        }
      }
    } catch (_) {}

    setIsGenerating(true);

    try {
      // Get all selected models that are not "none"
      const selectedModelsToGenerate = [];
      
      modelCards.forEach((modelCard) => {
        const selectedModelsForCard = getSelectedModelsForCard(modelCard.key);
        selectedModelsForCard.forEach((model) => {
          if (model.key !== "none") {
            selectedModelsToGenerate.push({
              modelKey: model.key,
              modelData: model,
              cardKey: modelCard.key
            });
          }
        });
      });

      if (selectedModelsToGenerate.length === 0) {
        toast.error("No valid models selected for generation");
        setIsGenerating(false);
        return;
      }

      // Prepare selected models information for database storage
      const selectedModelsInfo = {
        prompt: prompt,
        models: modelCards.map((card) => ({
          cardKey: card.key,
          cardName: card.name,
          selectedModels: getSelectedModelsForCard(card.key).map(m => ({
            key: m.key,
            name: m.name
          })),
        })),
        uploadedImage: uploadedImage
          ? {
              name: uploadedImage.name,
              hasImage: true,
            }
          : null,
      };

      // Generate images for all selected models
      let limitExceeded = false;
      const generationPromises = selectedModelsToGenerate.map(async ({ modelKey, modelData, cardKey }) => {
        const actualModelKey = getActualModelKey(modelKey);
        const falModel = FAL_AI_MODELS[actualModelKey];
        const settings = falModel?.defaultSettings || {};

        try {
          // If we have an uploaded image, use image-to-image generation
          if (uploadedImage) {
            const response = await imageService.generateImage(
              prompt,
              actualModelKey,
              settings,
              false, // generateMultiple
              1, // count
              uploadedImage.preview, // Pass the reference image
              selectedModelsInfo // Pass selected models info
            );
            if (!response.success && (didLimitExceed(response))) {
              limitExceeded = true;
            }
            return {
              modelKey,
              cardKey,
              success: response.success,
              result: response.results,
              error: response.error,
            };
          }

          // Regular text-to-image generation
          const response = await imageService.generateImage(
            prompt,
            actualModelKey,
            settings,
            false, // generateMultiple
            1, // count
            null, // no reference image
            selectedModelsInfo // Pass selected models info
          );
          if (!response.success && (didLimitExceed(response))) {
            limitExceeded = true;
          }
           if(response.error === "Generation limit exceeded" ){
              toast.warning("limit exeeded")
            }
          return {
            modelKey,
            cardKey,
            success: response.success,
            result: response.results,
            error: response.error,
          };
        } catch (error) {
          console.error(`Error generating for ${modelKey}:`, error);
          if (didLimitExceed(error)) {
            limitExceeded = true;
          }
          return {
            modelKey,
            cardKey,
            success: false,
            error: error.message,
          };
        }
      });

      const results = await Promise.all(generationPromises);

      // If limit exceeded anywhere, surface toast and abort updating results
      if (limitExceeded) {
        const msg = getFirstLimitMessage(results) || 'Generation limit exceeded. Please wait for reset or upgrade.';
        toast.error(msg, { position: 'top-right', autoClose: 5000 });
        try { blockAndLogout && blockAndLogout(msg); } catch (_) {}
        setIsGenerating(false);
        return;
      }

      // Update results state
      const newResults = { ...results };
      results.forEach((result) => {
        if (result) {
          newResults[result.modelKey] = result;
          if (result.cardKey) {
            newResults[getResultKey(result.cardKey, result.modelKey)] = result;
          }
        }
      });

      setResults(newResults);

      // Show success/error message accurately
      const successCount = results.filter(r => r && r.success).length;
      const totalCount = results.length;
      
      // Tell NextGen dashboard exactly how many credits to deduct!
      if (successCount > 0) {
        window.parent.postMessage({
          type: 'EDEN_GENERATION_SUCCESS',
          cost: successCount * 10
        }, '*');
      }

      if (successCount === 0) {
        const hasLimit = results.some((r) => didLimitExceed(r));
        if (hasLimit) {
          const msg = getFirstLimitMessage(results) || 'Generation limit exceeded. Please wait for reset or upgrade.';
          toast.error(msg, { position: 'top-right', autoClose: 5000 });
          try { blockAndLogout && blockAndLogout(msg); } catch (_) {}
        } else {
          toast.error('Failed to generate any images. Please try again.');
        }
      } else if (successCount < totalCount) {
        toast.success(`Generated ${successCount} out of ${totalCount} images successfully`);
      } else {
        toast.success(`Successfully generated images with ${totalCount} model${totalCount !== 1 ? 's' : ''}`);
      }
    } catch (error) {
      console.error("Generation error:", error);
      if (didLimitExceed(error)) {
        const msg = extractErrorMessage(error);
        toast.error(msg, { position: 'top-right', autoClose: 5000 });
        try { blockAndLogout && blockAndLogout(msg); } catch (_) {}
      } else {
        toast.error("Failed to generate images. Please try again.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImageUpload = async (file) => {
    if (file && file.type.startsWith("image/")) {
      // Compress the image to reduce payload size
      const compressImage = (file) => {
        return new Promise((resolve) => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          const img = new Image();

          img.onload = () => {
            // Calculate new dimensions (max 800px width/height)
            const maxSize = 800;
            let { width, height } = img;

            if (width > height) {
              if (width > maxSize) {
                height = (height * maxSize) / width;
                width = maxSize;
              }
            } else {
              if (height > maxSize) {
                width = (width * maxSize) / height;
                height = maxSize;
              }
            }

            canvas.width = width;
            canvas.height = height;

            // Draw and compress
            ctx.drawImage(img, 0, 0, width, height);
            const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.7); // 70% quality
            resolve(compressedDataUrl);
          };

          img.src = URL.createObjectURL(file);
        });
      };

      try {
        const compressedImageData = await compressImage(file);
        const uploadedImageData = {
          file,
          preview: compressedImageData,
          name: file.name,
        };
        setUploadedImage(uploadedImageData);

        // Optionally call backend to describe the image with LLM (but don't require it)
        setIsDescribingImage(true);
        try {
          const response = await imageService.describeImage(
            compressedImageData
          );
          if (response.success) {
            setPrompt(response.description);
            toast.success(
              "Image uploaded and described successfully! You can now generate images using the reference image."
            );
          } else {
            toast.success(
              "Image uploaded successfully! You can now generate images using the reference image."
            );
          }
        } catch (error) {
          console.error("Failed to describe image:", error);
          toast.success(
            "Image uploaded successfully! You can now generate images using the reference image."
          );
        } finally {
          setIsDescribingImage(false);
        }
      } catch (error) {
        console.error("Failed to compress image:", error);
        toast.error("Failed to process image. Please try again.");
      }
    }
  };

  const handleImageClick = (cardKey, modelKey) => {
    // Add visual feedback
    const clickKey = getResultKey(cardKey, modelKey);
    setClickedImage(clickKey);
    setTimeout(() => setClickedImage(null), 200);
    const result = results[clickKey];
    // Based on the API response structure: results.imageUrl
    const imageUrl = result?.result?.imageUrl;
    if (result?.success && imageUrl) {
        setPreviewImage({
        url: imageUrl,
        modelKey,
        metadata: result.result?.metadata,
      });
      setIsPreviewOpen(true);
    } else {
      console.error("No valid image URL found for preview", modelKey, result);
      toast.error("No image available for preview");
    }
  };

  const handlePreviewDownload = async (image) => {
    try {
      // Fetch the image as a blob
      const response = await fetch(image.url || image);
      const blob = await response.blob();

      // Create a download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `generated-image-${
        image.modelKey || "preview"
      }-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up the URL
      window.URL.revokeObjectURL(url);
      toast.success("Image downloaded successfully");
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download image");
    }
  };

  const handleUseSelectedImage = () => {
    // Find all successful results from selected models (up to 3)
    const selectedResults = [];
    
    // Check all model cards for successful results
    for (const modelCard of modelCards) {
      const selectedModelsForCard = getSelectedModelsForCard(modelCard.key);
      for (const model of selectedModelsForCard) {
        if (model.key !== "none" && selectedResults.length < 3) {
          const result = getResultForModel(modelCard.key, model.key);
          const imageUrl = result?.result?.imageUrl;
          if (result?.success && imageUrl) {
            selectedResults.push({ result, modelKey: model.key });
          }
        }
      }
    }

    if (selectedResults.length > 0) {
      // Store all selected images for video tab
      const selectedImagesData = selectedResults.map(({ result, modelKey }, index) => ({
        id: Date.now() + index,
        url: result.result.imageUrl,
        name: `Generated with ${modelKey}`,
        modelKey: modelKey,
        metadata: result.result?.metadata,
        source: "imageTab"
      }));

      // Pass the selected images to parent component
      if (onImageSelected) {
        onImageSelected(selectedImagesData);
      }

      // Navigate to video tab
      if (setActiveTab) {
        setActiveTab("video");
      } else if (onContinueToVideo) {
        onContinueToVideo();
      }

      toast.success(`${selectedResults.length} image${selectedResults.length > 1 ? 's' : ''} selected and proceeding to video generation`);
    } else {
      toast.error("Please generate and select at least one valid image first");
    }
  };

  const getResultForModel = (cardKey, modelKey) => {
    return results[getResultKey(cardKey, modelKey)] || null;
  };

  const getImageUrlForModel = (cardKey, modelKey) => {
    const result = getResultForModel(cardKey, modelKey);
    return result?.result?.imageUrl;
  };

  // Check if any selected model (by card) has a successful image result
  const anySelectedHaveValidImage = () => {
    for (const modelCard of modelCards) {
      const selectedModelsForCard = getSelectedModelsForCard(modelCard.key);
      for (const model of selectedModelsForCard) {
        if (model.key !== 'none') {
          const res = getResultForModel(modelCard.key, model.key);
          if (res?.success && res?.result?.imageUrl) return true;
        }
      }
    }
    return false;
  };

  const isModelGenerating = (modelKey) => {
    return (
      (isGenerating &&
        Object.values(selectedVersions).includes(modelKey) &&
        modelKey !== "none") ||
      (isAutoGenerating && modelKey !== "none")
    );
  };

  const getSelectedVersionForModel = (modelCard) => {
    // Get the selected version for this specific model card
    const selectedVersionKey = selectedVersions[modelCard.key];
    
    if (selectedVersionKey) {
      const selectedVersion = allModels.find(
        (model) => model.key === selectedVersionKey
      );
      return selectedVersion || allModels[0]; // Default to "None"
    }
    
    // Default to the first version (usually "None")
    return allModels[0];
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Header */}
      <div className="mb-6">
        <p className="text-gray-600 dark:text-gray-400 text-sm sm:text-base">
          Use this tool to generate a reference image for your video in the next
          step.
        </p>
      </div>

      {/* Model Selection Instructions */}
      {/* {!hasSelectedModels() ? (
        <div className="mb-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg">
          <p className="text-yellow-800 dark:text-yellow-200 text-sm">
            <strong>⚠️ No models selected:</strong> Please select at least one model from the dropdowns below to generate images.
          </p>
        </div>
      ) : (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
          <p className="text-green-800 dark:text-green-200 text-sm">
            <strong>✅ {getSelectedModelsCount()} model{getSelectedModelsCount() !== 1 ? 's' : ''} selected:</strong> Ready to generate images.
          </p>
        </div>
      )} */}

      {/* Model Selection Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
        {modelCards.map((modelCard) => {
          const currentModel = getCurrentModelForCard(modelCard.key);
          const selectedModelsForCard = getSelectedModelsForCard(modelCard.key);
          const isDropdownOpen = openDropdowns.has(modelCard.key);
          const hasMultipleModels = selectedModelsForCard.length > 1;

          return (
            <div
              key={modelCard.key}
              className={`bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors duration-300 ${
                selectedModelsForCard.length > 0
                  ? "ring-2 ring-black border-black"
                  : ""
              }`}
            >
              <div className="p-4 relative">
                {/* Header with model name and navigation */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 flex-1">
                    {/* Chevron icon on the left */}
                    <button
                      onClick={() => toggleDropdown(modelCard.key)}
                      className="text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition-colors duration-300"
                      title="Select models"
                    >
                      {isDropdownOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                    
                    {/* Model name */}
                    <div className="flex items-center gap-2 flex-1">
                    <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                        {currentModel.name}
                    </h3>
                      
                      {/* Model counter for multiple models */}
                      {hasMultipleModels && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {(currentModelIndices[modelCard.key] || 0) + 1}/{selectedModelsForCard.length}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                  {/* Download button */}
                    {getResultForModel(modelCard.key, currentModel.key)?.success &&
                      getResultForModel(modelCard.key, currentModel.key)?.result
                        ?.imageUrl && (
                        <button
                          onClick={() =>
                            handlePreviewDownload({
                              url: getImageUrlForModel(modelCard.key, currentModel.key),
                              modelKey: currentModel.key,
                            })
                          }
                          disabled={downloadingImages.has(currentModel.key)}
                          className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Download image"
                        >
                          {downloadingImages.has(currentModel.key) ? (
                            <LoadingSpinner size="sm" text="" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    {/* Checkbox for multiple selection */}
                    {currentModel.key !== "none" && (
  <input
    type="checkbox"
    name="selectedModel"
                        value={currentModel.key}
                        checked={selectedModels[modelCard.key]?.includes(currentModel.key) || false}
                        onChange={() => handleModelSelect(modelCard.key, currentModel.key)}
    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
  />
)}
                  </div>
                </div>

                {/* Separator line - matching the image */}
                <div className="border-b border-gray-200 dark:border-gray-600 mb-3"></div>

                {/* Floating dropdown menu */}
                {isDropdownOpen && (
                  <div className="absolute top-0 left-8 mt-1 w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50">
                    {allModels.map((model, index) => {
                      const isSelected = selectedModels[modelCard.key]?.includes(model.key) || false;
                      return (
                      <button
                          key={model.key}
                          onClick={() => handleModelSelect(modelCard.key, model.key)}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200 ${
                            isSelected
                            ? "bg-blue-50 dark:bg-blue-900 text-blue-600 dark:text-blue-400"
                            : "text-gray-700 dark:text-gray-300"
                        } ${
                            index === 0
                            ? "rounded-t-lg"
                            : ""
                        } ${
                            index === allModels.length - 1
                            ? "rounded-b-lg"
                            : ""
                        }`}
                      >
                          <div className="flex items-center justify-between">
                            <div className="font-medium">{model.name}</div>
                            {isSelected && (
                              <div className="text-xs text-blue-600 dark:text-blue-400">
                                ✓
                              </div>
                            )}
                          </div>
                      </button>
                      );
                    })}
                  </div>
                )}

                <div className="min-h-32 sm:min-h-48 bg-gray-50 dark:bg-gray-700 rounded border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center relative overflow-hidden group">
                  {/* Left navigation arrow */}
                  {hasMultipleModels && (
                    <button
                      onClick={() => {
                        const currentIndex = currentModelIndices[modelCard.key] || 0;
                        const newIndex = currentIndex > 0 ? currentIndex - 1 : selectedModelsForCard.length - 1;
                        setCurrentModelIndices(prev => ({
                          ...prev,
                          [modelCard.key]: newIndex
                        }));
                      }}
                      className="absolute left-2 top-1/2 transform -translate-y-1/2 z-10 p-2 bg-white dark:bg-gray-800 rounded-full shadow-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-300"
                      title="Previous model (←)"
                    >
                      <ArrowRight className="w-4 h-4 rotate-180" />
                    </button>
                  )}

                  {/* Right navigation arrow */}
                  {hasMultipleModels && (
                    <button
                      onClick={() => {
                        const currentIndex = currentModelIndices[modelCard.key] || 0;
                        const newIndex = currentIndex < selectedModelsForCard.length - 1 ? currentIndex + 1 : 0;
                        setCurrentModelIndices(prev => ({
                          ...prev,
                          [modelCard.key]: newIndex
                        }));
                      }}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 z-10 p-2 bg-white dark:bg-gray-800 rounded-full shadow-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-300"
                      title="Next model (→)"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {isModelGenerating(currentModel.key) ? (
                    <LoadingSpinner
                      size="md"
                      text="Generating..."
                      className="min-h-32 sm:min-h-48"
                    />
                  ) : getResultForModel(modelCard.key, currentModel.key)?.success &&
                    getImageUrlForModel(modelCard.key, currentModel.key) ? (
                    <div
                      className={`relative w-full h-full group cursor-pointer transition-all duration-200 ${
                        clickedImage === getResultKey(modelCard.key, currentModel.key)
                          ? "ring-2 ring-blue-500 ring-opacity-75"
                          : ""
                      }`}
                      onClick={() => handleImageClick(modelCard.key, currentModel.key)}
                    >
                      <img
                        src={getImageUrlForModel(modelCard.key, currentModel.key)}
                        alt={`Generated with ${currentModel.name}`}
                        className="w-full h-full object-cover rounded transition-transform duration-300 group-hover:scale-105 pointer-events-none"
                      />
                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300 flex items-center justify-center pointer-events-none">
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-white text-sm font-medium">
                          Click to preview
                        </div>
                      </div>
                    </div>
                  ) : getResultForModel(modelCard.key, currentModel.key)?.error ? (
                    <div className="text-center p-4">
                      <div className="text-red-500 dark:text-red-400 text-xs sm:text-sm mb-2">
                        Generation Failed
                      </div>
                      <div className="text-gray-400 text-xs">
                        {getResultForModel(modelCard.key, currentModel.key).error}
                      </div>
                    </div>
                  ) : currentModel.key === "none" ? (
                    <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm text-center px-2">
                      Skip image generation
                    </span>
                  ) : (
                    <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm text-center px-2">
                      No image generated
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Section */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 sm:p-6 transition-colors duration-300 overflow-hidden">
        <div className="flex items-start gap-4 mb-4">
                      <div className="relative">
              {uploadedImage ? (
                <div className="w-10 h-10 rounded-lg border-2 border-gray-300 dark:border-gray-600 overflow-hidden relative group">
                  <img
                    src={uploadedImage.preview}
                    alt="Uploaded reference"
                    className="w-full h-full object-cover"
                  />
                  {/* Overlay with upload button on hover */}
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-300 flex items-center justify-center">
                    <button
                      className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 p-1 bg-white bg-opacity-90 rounded"
                      onClick={() => {
                        const input = document.createElement("input");
                        input.type = "file";
                        input.accept = "image/*";
                        input.onchange = (e) => {
                          const file = e.target.files[0];
                          if (file) {
                            handleImageUpload(file);
                          }
                        };
                        input.click();
                      }}
                    >
                      <Plus className="w-3 h-3 text-gray-600" />
                    </button>
                  </div>
                  {/* Remove button */}
                  <button
                    className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-xs transition-colors duration-300"
                    onClick={() => setUploadedImage(null)}
                    title="Remove image"
                  >
                    ×
                  </button>
                  {/* Loading spinner overlay when describing image */}
                  {isDescribingImage && (
                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded-lg">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors duration-300 flex-shrink-0"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = "image/*";
                    input.onchange = (e) => {
                      const file = e.target.files[0];
                      if (file) {
                        handleImageUpload(file);
                      }
                    };
                    input.click();
                  }}
                  disabled={isDescribingImage}
                >
                  {isDescribingImage ? (
                    <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <Plus className="w-4 h-4 text-gray-400" />
                  )}
                </button>
              )}
            </div>
          <div className="flex-1 w-full max-w-5xl relative">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe an image to generate. You can optionally upload a reference image to enhance the generation."
              className="w-full p-3 pr-32 sm:pr-40 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300 text-sm sm:text-base resize-none"
              rows={7}
              disabled={isGenerating || isAutoGenerating}
            />

            {/* Generate button positioned in bottom-right corner of the textarea */}
            <div className="absolute bottom-3 right-3">
              <button
                onClick={handleAutoGenerate}
                disabled={isAutoGenerating || !prompt.trim() || !hasSelectedModels()}
                className={`flex items-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-3 ${
                  isAutoGenerating || !prompt.trim() || !hasSelectedModels()
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-black hover:bg-gray-800"
                } text-white rounded-lg text-xs sm:text-sm font-medium transition-colors duration-300`}
                title={!hasSelectedModels() ? "Please select at least one model to generate images" : ""}
              >
                {isAutoGenerating ? (
                  <>
                    <LoadingSpinner size="sm" text="" />
                    <span className="hidden sm:inline">Generating...</span>
                    <span className="sm:hidden">...</span>
                  </>
                ) : !hasSelectedModels() ? (
                  <>
                    <AlertCircle size={12} className="sm:w-4 sm:h-4" />
                    <span className="hidden sm:inline">No Models Selected</span>
                    <span className="sm:hidden">No Models</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={12} className="sm:w-4 sm:h-4" />
                    <span className="hidden sm:inline">Generate Images</span>
                    <span className="sm:hidden">Generate</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Use Selected Image button outside the prompt box */}
        <div className="flex justify-end mt-4 sm:mt-6">
          <button
            onClick={handleUseSelectedImage}
            disabled={!anySelectedHaveValidImage()}
            className={`flex items-center gap-1.5 px-4 sm:px-6 py-2.5 sm:py-3 ${
              !anySelectedHaveValidImage()
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-black hover:bg-gray-800"
            } text-white rounded-lg text-xs sm:text-sm font-medium transition-colors duration-300 whitespace-nowrap`}
          >
            Use Selected Images
            <ArrowRight size={12} className="sm:w-3 sm:h-3" />
          </button>
        </div>
      </div>

      {/* Image Preview Modal */}
      <ImagePreview
        image={previewImage}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        onDownload={handlePreviewDownload}
      />
    </div>
  );
};

export default ImageTab;