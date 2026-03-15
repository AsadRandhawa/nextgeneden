import { apiCall } from './api';

export const imageService = {
  // Get available models
  async getModels() {
    return apiCall('/image/models');
  },

  // Generate image
  async generateImage(prompt, model, settings = {}, generateMultiple = false, count = 1, referenceImage = null, selectedModels = null) {
    const requestBody = {
      prompt,
      model,
      settings,
      generateMultiple,
      count
    };

    // Add reference image if provided for image-to-image generation
    if (referenceImage) {
      requestBody.referenceImage = referenceImage;
    }

    // Add selected models information for database storage
    if (selectedModels) {
      requestBody.selectedModels = selectedModels;
    }

    return apiCall('/image/generate', {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });
  },

  // Describe uploaded image using LLM
  async describeImage(imageData) {
    return apiCall('/image/describe', {
      method: 'POST',
      body: JSON.stringify({
        imageData
      })
    });
  },

  // Enhance prompt with uploaded image
  async enhancePromptWithImage(prompt, imageData) {
    return apiCall('/image/enhance', {
      method: 'POST',
      body: JSON.stringify({
        prompt,
        imageData
      })
    });
  },

  // Analyze image style
  async analyzeImageStyle(imageData) {
    return apiCall('/image/analyze-style', {
      method: 'POST',
      body: JSON.stringify({
        imageData
      })
    });
  },

  // Get generation history
  async getHistory(page = 1, limit = 20, type = 'image') {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      type
    });
    return apiCall(`/image/history?${params}`);
  },

  // Get specific prompt
  async getPrompt(id) {
    return apiCall(`/image/prompt/${id}`);
  },

  // Delete prompt
  async deletePrompt(id) {
    return apiCall(`/image/prompt/${id}`, {
      method: 'DELETE'
    });
  },

  // Regenerate image
  async regenerateImage(id, settings = {}) {
    return apiCall(`/image/regenerate/${id}`, {
      method: 'POST',
      body: JSON.stringify({ settings })
    });
  }
};

// Frontend model configurations (matching the image design)
export const FAL_AI_MODELS = {
  'gemini-2-5-flash': {
    name: 'Gemini 2.5 Flash',
    description: 'Google\'s advanced image generation model with high quality and speed',
    endpoint: 'fal-ai/nano-banana',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 20,
      guidance_scale: 7.5,
      sync_mode: true
    }
  },
  'imagen-4-0-ultra': {
    name: 'Imagen 4.0 Ultra',
    description: 'Google\'s most advanced text-to-image model with ultra-high quality',
    endpoint: 'fal-ai/imagen4/preview/ultra',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 25,
      guidance_scale: 8.0,
      sync_mode: true
    }
  },
  'gpt-image-1': {
    name: 'GPT Image 1',
    description: 'OpenAI\'s text-to-image model with BYOK support via FAL',
    endpoint: 'fal-ai/gpt-image-1/text-to-image/byok',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 20,
      guidance_scale: 7.5,
      sync_mode: true
    }
  },
  'imagen-4-0-generate': {
    name: 'Imagen 4.0 Generate',
    description: 'Google\'s Imagen 4.0 model for high-quality image generation',
    endpoint: 'fal-ai/imagen4/preview',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 25,
      guidance_scale: 8.0,
      sync_mode: true
    }
  },
  'seedream-3': {
    name: 'Seedream 3',
    description: 'ByteDance\'s advanced text-to-image generation model',
    endpoint: 'fal-ai/bytedance/seedream/v3/text-to-image',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 20,
      guidance_scale: 7.5,
      sync_mode: true
    }
  },
  'seedream-4': {
    name: 'Seedream 4',
    description: 'ByteDance\'s latest text-to-image generation model with enhanced quality',
    endpoint: 'fal-ai/bytedance/seedream/v4/text-to-image',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 20,
      guidance_scale: 7.5,
      sync_mode: true
    }
  },
  'flux-1-kontext-pro': {
    name: 'FLUX 1 Kontext Pro',
    description: 'FLUX.1 Kontext Pro for professional image generation with context',
    endpoint: 'fal-ai/flux-1',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 20,
      guidance_scale: 7.5,
      sync_mode: true
    }
  },
  'qwen-image': {
    name: 'Qwen Image',
    description: 'Advanced text-to-image generation with enhanced text rendering',
    endpoint: 'fal-ai/qwen-image',
    defaultSettings: {
      image_size: '1024x1024',
      num_inference_steps: 20,
      guidance_scale: 7.5,
      sync_mode: true
    }
  }
};

// Image size options
export const IMAGE_SIZES = [
  '512x512',
  '768x768', 
  '1024x1024',
  '1024x1536',
  '1536x1024'
];

// Client-side validation
export const validatePrompt = (prompt) => {
  if (!prompt || typeof prompt !== 'string') {
    return { valid: false, error: 'Prompt must be a non-empty string' };
  }

  const trimmed = prompt.trim();
  
  if (trimmed.length < 3) {
    return { valid: false, error: 'Prompt must be at least 3 characters long' };
  }

  if (trimmed.length > 1000) {
    return { valid: false, error: 'Prompt must be less than 1000 characters' };
  }

  return { valid: true };
};

export const validateSettings = (settings, modelKey) => {
  if (!settings || typeof settings !== 'object') {
    return { valid: false, error: 'Settings must be an object' };
  }

  // Image size validation
  if (settings.image_size && !IMAGE_SIZES.includes(settings.image_size)) {
    return { valid: false, error: `Invalid image size. Must be one of: ${IMAGE_SIZES.join(', ')}` };
  }

  // Guidance scale validation
  if (settings.guidance_scale !== undefined) {
    if (settings.guidance_scale < 1 || settings.guidance_scale > 20) {
      return { valid: false, error: 'Guidance scale must be between 1 and 20' };
    }
  }

  // Inference steps validation
  if (settings.num_inference_steps !== undefined) {
    if (settings.num_inference_steps < 1 || settings.num_inference_steps > 50) {
      return { valid: false, error: 'Number of inference steps must be between 1 and 50' };
    }
  }

  return { valid: true };
};
