const dotenv=require('dotenv');
const fal = require('@fal-ai/serverless-client');


dotenv.config();
// Configure fal.ai client
fal.config({
  credentials: process.env.FAL_AI_KEY,
  requestMiddleware: (request) => {
    request.timeout = 30000; // 30 seconds timeout
    return request;
  }
});

// Available fal.ai models for image generation
const FAL_AI_MODELS = {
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
      sync_mode: true,
      openai_api_key: process.env.OPENAI_API_KEY // Move this to defaultSettings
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
    },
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

class FalAIService {
  static getAvailableModels() {
    return FAL_AI_MODELS;
  }

  static async testConnection() {
    try {
      console.log('Testing Fal.ai connection...');
      // Try a simple test with minimal payload
      const testResult = await fal.run('fal-ai/flux-1', {
        input: {
          prompt: 'test'
        }
      });
      console.log('Fal.ai connection test successful');
      return { success: true, message: 'Connection successful' };
    } catch (error) {
      console.error('Fal.ai connection test failed:', error.message);
      return { 
        success: false, 
        error: error.message,
        code: error.code,
        details: 'Please check your FAL_AI_KEY and internet connection'
      };
    }
  }

  static async generateImage(prompt, modelKey, settings = {}) {
    try {
      const model = FAL_AI_MODELS[modelKey];
      if (!model) {
        throw new Error(`Model ${modelKey} not found`);
      }

      // Merge default settings with provided settings
      const finalSettings = {
        ...model.defaultSettings,
        ...settings
      };

      // Prepare the payload based on model-specific requirements
      let payload = {
        prompt: prompt
      };

      // Try different parameter combinations based on model type
      if (modelKey === 'gemini-2-5-flash') {
        // Nano Banana - try minimal parameters first
        payload = {
          prompt: prompt
        };
        // Only add image_size if different from default
        if (finalSettings.image_size && finalSettings.image_size !== '1024x1024') {
          payload.image_size = finalSettings.image_size;
        }
      } else if (modelKey === 'imagen-4-0-ultra' || modelKey === 'imagen-4-0-generate') {
        // Imagen models - try with basic parameters
        payload = {
          prompt: prompt,
          image_size: finalSettings.image_size || '1024x1024'
        };
      } else if (modelKey === 'gpt-image-1') {
        const openaiKey = process.env.OPENAI_API_KEY || settings.openai_api_key;
        if (!openaiKey) {
          throw new Error('Missing OPENAI_API_KEY for gpt-image-1');
        }

        payload = {
          prompt: prompt,
          image_size: finalSettings.image_size || '1024x1024',
          openai_api_key: openaiKey
        };

        // Make direct API call
        const response = await fetch('https://fal.run/fal-ai/gpt-image-1/text-to-image/byok', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Key ${process.env.FAL_AI_KEY}`
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(`GPT Image 1 API error: ${response.status} - ${JSON.stringify(errorData)}`);
        }

        const result = await response.json();
        return {
          success: true,
          model: 'GPT Image 1',
          modelKey: modelKey,
          imageUrl: result?.images?.[0]?.url || result?.image?.url,
          metadata: {
            prompt,
            settings: finalSettings,
            model: 'GPT Image 1'
          }
        };
      } else if (modelKey === 'seedream-3' || modelKey === 'seedream-4') {
        // Seedream models - try with different parameter names
        payload = {
          prompt: prompt,
          size: finalSettings.image_size || '1024x1024',
          num_inference_steps: finalSettings.num_inference_steps || 20,
          guidance_scale: finalSettings.guidance_scale || 7.5
        };
      } else if (modelKey === 'flux-1-kontext-pro') {
        // FLUX Kontext Pro - try with basic parameters
        payload = {
          prompt: prompt,
          image_size: finalSettings.image_size || '1024x1024'
        };
        // Add reference image if provided
        if (settings.referenceImage) {
          payload.image = settings.referenceImage;
        }
      } else if (modelKey === 'qwen-image') {
        // Qwen Image - try with basic parameters
        payload = {
          prompt: prompt,
          image_size: finalSettings.image_size || '1024x1024'
        };
      } else {
        // Default - minimal parameters
        payload = {
          prompt: prompt
        };
      }

      console.log(`Generating image with ${model.name}...`);
      console.log('Model endpoint:', model.endpoint);
      try {
        const safePayload = { ...payload };
        if (safePayload.api_key) safePayload.api_key = '***';
        if (safePayload.openai_api_key) safePayload.openai_api_key = '***';
        console.log('Payload:', JSON.stringify(safePayload, null, 2));
      } catch (_) {
        // no-op
      }

      let result;
      let retryCount = 0;
      const maxRetries = 3;
      
      while (retryCount < maxRetries) {
        try {
          console.log(`Attempt ${retryCount + 1} for ${model.name}...`);
          result = await fal.run(model.endpoint, {
            input: payload
          });
          break; // Success, exit retry loop
        } catch (error) {
          retryCount++;
          console.error(`Attempt ${retryCount} failed:`, error.message);
          
          // If it's a 400/422 error and we haven't tried the minimal payload yet, try that
          if ((error.status === 400 || error.status === 422) && retryCount === 1 && Object.keys(payload).length > 1) {
            console.log('Trying with minimal payload (prompt only)...');
            payload = { prompt: prompt };
            continue;
          }
          
          // If it's still a 400/422 error and we're on the second retry, try alternative parameter names
          if ((error.status === 400 || error.status === 422) && retryCount === 2 && (modelKey === 'gpt-image-1' || modelKey === 'seedream-3' || modelKey === 'seedream-4')) {
            console.log('Trying with alternative parameter names...');
            if (modelKey === 'gpt-image-1') {
              payload = {
                prompt: prompt,
                size: finalSettings.image_size || '1024x1024'
              };
            } else if (modelKey === 'seedream-3' || modelKey === 'seedream-4') {
              payload = {
                prompt: prompt,
                image_size: finalSettings.image_size || '1024x1024'
              };
            }
            continue;
          }
          
          // Handle network timeouts with retry logic
          if (error.code === 'UND_ERR_CONNECT_TIMEOUT' || error.message.includes('timeout')) {
            if (retryCount < maxRetries) {
              console.log(`Network timeout, retrying in ${retryCount * 2} seconds...`);
              await new Promise(resolve => setTimeout(resolve, retryCount * 2000));
              continue;
            } else {
              throw new Error(`Network timeout after ${maxRetries} attempts. Please check your internet connection and Fal.ai service status.`);
            }
          } else {
            throw error; // Re-throw other errors
          }
        }
      }

      return {
        success: true,
        model: model.name,
        modelKey: modelKey,
        imageUrl: result.images?.[0]?.url || result.image?.url,
        metadata: {
          prompt: prompt,
          settings: finalSettings,
          model: model.name
        }
      };

    } catch (error) {
      console.error('Fal.ai generation error:', error);
      console.error('Error details:', {
        message: error.message,
        status: error.status,
        statusCode: error.statusCode,
        body: error.body,
        response: error.response
      });
      
      // Log more detailed error information
      if (error.body && error.body.detail) {
        console.error('Validation details:', JSON.stringify(error.body.detail, null, 2));
      }
      
      // Extract more specific error information
      let errorMessage = error.message;
      if (error.status === 400) {
        errorMessage = `API call failed: 400 - ${error.message}`;
        if (error.body && error.body.detail) {
          errorMessage += ` (${JSON.stringify(error.body.detail)})`;
        }
      } else if (error.status === 401) {
        errorMessage = `Authentication failed: 401 - ${error.message}`;
      } else if (error.status === 403) {
        errorMessage = `Access forbidden: 403 - ${error.message}`;
      } else if (error.status === 429) {
        errorMessage = `Rate limit exceeded: 429 - ${error.message}`;
      }
      
      // Build a more readable details message when available
      let detailsText = null;
      try {
        if (Array.isArray(error.body?.detail) && error.body.detail.length > 0) {
          const first = error.body.detail[0];
          detailsText = typeof first === 'string' ? first : (first?.msg || first?.message || JSON.stringify(first));
        }
      } catch (_) {}

      return {
        success: false,
        error: detailsText ? `${errorMessage} - ${detailsText}` : errorMessage,
        details: error.body?.detail || null,
        model: FAL_AI_MODELS[modelKey]?.name || modelKey
      };
    }
  }

  static async generateMultipleImages(prompt, modelKey, count = 1, settings = {}) {
    const results = [];
    
    for (let i = 0; i < count; i++) {
      try {
        console.log(`Generating image ${i + 1}/${count} with ${modelKey}...`);
        const result = await this.generateImage(prompt, modelKey, settings);
        results.push({
          ...result,
          index: i
        });
        
        // Add a small delay between requests to avoid overwhelming the API
        if (i < count - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`Failed to generate image ${i + 1}:`, error.message);
        results.push({
          success: false,
          error: error.message,
          index: i,
          model: FAL_AI_MODELS[modelKey]?.name || modelKey
        });
        
        // If it's a network timeout, add a longer delay before next attempt
        if (error.code === 'UND_ERR_CONNECT_TIMEOUT') {
          console.log('Network timeout detected, waiting 5 seconds before next attempt...');
          await new Promise(resolve => setTimeout(resolve, 5000));
        }
      }
    }

    return results;
  }

  static validatePrompt(prompt) {
    if (!prompt || typeof prompt !== 'string') {
      return { valid: false, error: 'Prompt must be a non-empty string' };
    }

    if (prompt.trim().length < 3) {
      return { valid: false, error: 'Prompt must be at least 3 characters long' };
    }

    if (prompt.length > 1000) {
      return { valid: false, error: 'Prompt must be less than 1000 characters' };
    }

    return { valid: true };
  }

  static validateSettings(settings, modelKey) {
    const model = FAL_AI_MODELS[modelKey];
    if (!model) {
      return { valid: false, error: `Invalid model: ${modelKey}` };
    }

    // Validate image size
    if (settings.image_size) {
      const validSizes = ['512x512', '768x768', '1024x1024', '1024x1536', '1536x1024'];
      if (!validSizes.includes(settings.image_size)) {
        return { valid: false, error: `Invalid image size. Must be one of: ${validSizes.join(', ')}` };
      }
    }

    // Validate guidance scale
    if (settings.guidance_scale) {
      if (settings.guidance_scale < 1 || settings.guidance_scale > 20) {
        return { valid: false, error: 'Guidance scale must be between 1 and 20' };
      }
    }

    // Validate inference steps
    if (settings.num_inference_steps) {
      if (settings.num_inference_steps < 1 || settings.num_inference_steps > 50) {
        return { valid: false, error: 'Number of inference steps must be between 1 and 50' };
      }
    }

    return { valid: true };
  }
}

module.exports = FalAIService;
