import { apiCall } from './api';

// Unified prompt service for all generation types
export const promptService = {
  // Create a new prompt
  async createPrompt(promptData) {
    return apiCall('/prompts', {
      method: 'POST',
      body: JSON.stringify(promptData)
    });
  },

  // Get prompts by type
  async getPrompts(type, page = 1, limit = 10) {
    const params = new URLSearchParams({
      type,
      page: page.toString(),
      limit: limit.toString()
    });
    
    return apiCall(`/prompts?${params}`);
  },

  // Get specific prompt by ID
  async getPrompt(id) {
    return apiCall(`/prompts/${id}`);
  },

  // Update prompt
  async updatePrompt(id, updateData) {
    return apiCall(`/prompts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updateData)
    });
  },

  // Delete prompt
  async deletePrompt(id) {
    return apiCall(`/prompts/${id}`, {
      method: 'DELETE'
    });
  },

  // Get prompt statistics
  async getPromptStats() {
    return apiCall('/prompts/stats');
  },

  // Search prompts
  async searchPrompts(query, type = null, page = 1, limit = 10) {
    const params = new URLSearchParams({
      q: query,
      page: page.toString(),
      limit: limit.toString()
    });
    
    if (type) {
      params.append('type', type);
    }
    
    return apiCall(`/prompts/search?${params}`);
  }
};

// Prompt validation utilities
export const promptValidation = {
  // Validate prompt content
  validateContent(content, type = 'general') {
    if (!content || typeof content !== 'string') {
      return { valid: false, error: 'Prompt content must be a non-empty string' };
    }

    const trimmed = content.trim();
    
    if (trimmed.length < 3) {
      return { valid: false, error: 'Prompt must be at least 3 characters long' };
    }

    // Type-specific validation
    switch (type) {
      case 'image':
        if (trimmed.length > 1000) {
          return { valid: false, error: 'Image prompt must be less than 1000 characters' };
        }
        break;
      case 'video':
        if (trimmed.length > 2000) {
          return { valid: false, error: 'Video prompt must be less than 2000 characters' };
        }
        break;
      case 'llm':
        if (trimmed.length > 5000) {
          return { valid: false, error: 'LLM prompt must be less than 5000 characters' };
        }
        break;
      default:
        if (trimmed.length > 1000) {
          return { valid: false, error: 'Prompt must be less than 1000 characters' };
        }
    }

    return { valid: true };
  },

  // Validate prompt settings
  validateSettings(settings, type, model = null) {
    if (!settings || typeof settings !== 'object') {
      return { valid: false, error: 'Settings must be an object' };
    }

    // Type-specific validation
    switch (type) {
      case 'image':
        return this.validateImageSettings(settings, model);
      case 'video':
        return this.validateVideoSettings(settings, model);
      case 'llm':
        return this.validateLLMSettings(settings, model);
      default:
        return { valid: true };
    }
  },

  // Validate image generation settings
  validateImageSettings(settings, model) {
    // Image size validation
    if (settings.image_size) {
      const validSizes = ['512x512', '768x768', '1024x1024', '1024x1536', '1536x1024'];
      if (!validSizes.includes(settings.image_size)) {
        return { valid: false, error: `Invalid image size. Must be one of: ${validSizes.join(', ')}` };
      }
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
  },

  // Validate video generation settings
  validateVideoSettings(settings, model) {
    // Duration validation
    if (settings.duration !== undefined) {
      if (settings.duration < 1 || settings.duration > 60) {
        return { valid: false, error: 'Video duration must be between 1 and 60 seconds' };
      }
    }

    // FPS validation
    if (settings.fps !== undefined) {
      if (settings.fps < 1 || settings.fps > 60) {
        return { valid: false, error: 'FPS must be between 1 and 60' };
      }
    }

    return { valid: true };
  },

  // Validate LLM settings
  validateLLMSettings(settings, model) {
    // Temperature validation
    if (settings.temperature !== undefined) {
      if (settings.temperature < 0 || settings.temperature > 2) {
        return { valid: false, error: 'Temperature must be between 0 and 2' };
      }
    }

    // Max tokens validation
    if (settings.max_tokens !== undefined) {
      if (settings.max_tokens < 1 || settings.max_tokens > 4000) {
        return { valid: false, error: 'Max tokens must be between 1 and 4000' };
      }
    }

    return { valid: true };
  }
};

// Prompt templates for different use cases
export const promptTemplates = {
  image: {
    portrait: "A professional portrait of {subject} in {style} style, {lighting} lighting, {background} background, high quality, detailed",
    landscape: "A breathtaking landscape of {location} during {time_of_day}, {weather} weather, {style} style, cinematic, high resolution",
    concept: "A {style} concept art of {subject}, {mood} mood, {lighting} lighting, detailed, professional",
    abstract: "An abstract {style} artwork featuring {elements}, {color_scheme} color palette, {mood} atmosphere, artistic"
  },
  video: {
    story: "A {genre} video story about {subject}, {mood} tone, {style} visual style, {duration} seconds, smooth motion",
    commercial: "A professional commercial video for {product}, {target_audience} audience, {style} style, {duration} seconds",
    animation: "An animated {style} video featuring {characters}, {setting}, {mood} mood, {duration} seconds, smooth animation"
  },
  llm: {
    creative: "You are a creative writer. Write a {genre} story about {topic} in {style} style. Keep it engaging and original.",
    technical: "You are a technical expert. Explain {topic} in {detail_level} detail for {audience} audience. Include examples and best practices.",
    analysis: "Analyze {subject} from {perspective} perspective. Consider {factors} and provide {output_format} recommendations."
  }
};

// Prompt enhancement utilities
export const promptEnhancement = {
  // Add style modifiers to image prompts
  addImageStyle(prompt, style) {
    const styleModifiers = {
      'photorealistic': 'photorealistic, highly detailed, professional photography',
      'artistic': 'artistic, creative, stylized, painterly',
      'cinematic': 'cinematic, dramatic lighting, movie poster style',
      'minimalist': 'minimalist, clean, simple, elegant',
      'vintage': 'vintage, retro, classic, nostalgic',
      'futuristic': 'futuristic, sci-fi, advanced technology, sleek'
    };

    const modifier = styleModifiers[style] || '';
    return modifier ? `${prompt}, ${modifier}` : prompt;
  },

  // Add quality modifiers
  addQualityModifiers(prompt, quality = 'high') {
    const qualityModifiers = {
      'low': 'basic quality',
      'medium': 'good quality, detailed',
      'high': 'high quality, detailed, professional',
      'ultra': 'ultra high quality, extremely detailed, masterpiece'
    };

    const modifier = qualityModifiers[quality] || qualityModifiers.high;
    return `${prompt}, ${modifier}`;
  },

  // Add technical specifications
  addTechnicalSpecs(prompt, specs = {}) {
    let enhanced = prompt;
    
    if (specs.resolution) {
      enhanced += `, ${specs.resolution} resolution`;
    }
    
    if (specs.aspect_ratio) {
      enhanced += `, ${specs.aspect_ratio} aspect ratio`;
    }
    
    if (specs.lighting) {
      enhanced += `, ${specs.lighting} lighting`;
    }
    
    if (specs.camera) {
      enhanced += `, ${specs.camera} camera`;
    }
    
    return enhanced;
  }
};

// Prompt history and favorites management
export const promptHistory = {
  // Save prompt to local storage
  saveToHistory(promptData) {
    try {
      const history = this.getHistory();
      const newEntry = {
        ...promptData,
        id: Date.now(),
        timestamp: new Date().toISOString()
      };
      
      history.unshift(newEntry);
      
      // Keep only last 50 entries
      if (history.length > 50) {
        history.splice(50);
      }
      
      localStorage.setItem('promptHistory', JSON.stringify(history));
      return true;
    } catch (error) {
      console.error('Failed to save prompt to history:', error);
      return false;
    }
  },

  // Get prompt history from local storage
  getHistory() {
    try {
      const history = localStorage.getItem('promptHistory');
      return history ? JSON.parse(history) : [];
    } catch (error) {
      console.error('Failed to get prompt history:', error);
      return [];
    }
  },

  // Clear prompt history
  clearHistory() {
    try {
      localStorage.removeItem('promptHistory');
      return true;
    } catch (error) {
      console.error('Failed to clear prompt history:', error);
      return false;
    }
  },

  // Save prompt as favorite
  saveFavorite(promptData) {
    try {
      const favorites = this.getFavorites();
      const newFavorite = {
        ...promptData,
        id: Date.now(),
        timestamp: new Date().toISOString()
      };
      
      favorites.unshift(newFavorite);
      localStorage.setItem('promptFavorites', JSON.stringify(favorites));
      return true;
    } catch (error) {
      console.error('Failed to save prompt as favorite:', error);
      return false;
    }
  },

  // Get favorites from local storage
  getFavorites() {
    try {
      const favorites = localStorage.getItem('promptFavorites');
      return favorites ? JSON.parse(favorites) : [];
    } catch (error) {
      console.error('Failed to get prompt favorites:', error);
      return [];
    }
  },

  // Remove favorite
  removeFavorite(id) {
    try {
      const favorites = this.getFavorites();
      const filtered = favorites.filter(fav => fav.id !== id);
      localStorage.setItem('promptFavorites', JSON.stringify(filtered));
      return true;
    } catch (error) {
      console.error('Failed to remove favorite:', error);
      return false;
    }
  }
};
