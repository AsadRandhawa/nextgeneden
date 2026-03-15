const axios = require('axios');

class LLMService {
  constructor() {
    this.openRouterApiKey = process.env.OPENROUTER_API_KEY;
    this.baseUrl = 'https://openrouter.ai/api/v1';
    this.maxRetries = 3;
    this.retryDelay = 1000; // 1 second
  }

  // Available LLM models - All models available in every dropdown, no provider splitting
  static getAvailableModels() {
    return {
      'none': {
        id: 'none',
        name: 'None',
        provider: 'None',
        maxTokens: 0,
        supportsImages: false
      },
      'gpt-4o-mini': {
        id: 'openai/gpt-4o-mini',
        name: 'GPT-4o Mini',
        provider: 'OpenAI',
        maxTokens: 16384,
        supportsImages: false
      },
      'gpt-4o': {
        id: 'openai/gpt-4o',
        name: 'GPT-4o',
        provider: 'OpenAI',
        maxTokens: 128000,
        supportsImages: true
      },
      'gpt-4.1': {
        id: 'openai/gpt-4o', // Fallback to GPT-4o as GPT-4.1 might not be available
        name: 'GPT-4.1',
        provider: 'OpenAI',
        maxTokens: 128000,
        supportsImages: true
      },
      'claude-3.5-sonnet': {
        id: 'anthropic/claude-3.5-sonnet',
        name: 'Claude 3.5 Sonnet',
        provider: 'Anthropic',
        maxTokens: 200000,
        supportsImages: false
      },
      'claude-3.7-sonnet': {
        id: 'anthropic/claude-3.7-sonnet',
        name: 'Claude 3.7 Sonnet',
        provider: 'Anthropic',
        maxTokens: 200000,
        supportsImages: false
      },
      'claude-opus-4': {
        id: 'anthropic/claude-opus-4',
        name: 'Claude Opus 4',
        provider: 'Anthropic',
        maxTokens: 200000,
        supportsImages: false
      },
      'gemini-2.0-flash': {
        id: 'google/gemini-2.0-flash-001',
        name: 'Gemini 2.0 Flash',
        provider: 'Google',
        maxTokens: 1048576,
        supportsImages: false
      },
      'gemini-2.5-flash': {
        id: 'google/gemini-2.5-flash-preview-05-20',
        name: 'Gemini 2.5 Flash',
        provider: 'Google',
        maxTokens: 1048576,
        supportsImages: false
      },
      'gemini-2.5-pro': {
        id: 'google/gemini-2.5-pro',
        name: 'Gemini 2.5 Pro',
        provider: 'Google',
        maxTokens: 1048576,
        supportsImages: false
      },
      'deepseek-chat': {
        id: 'deepseek/deepseek-chat-v3-0324',
        name: 'DeepSeek Chat',
        provider: 'DeepSeek',
        maxTokens: 32768,
        supportsImages: false
      },
      'grok-3-beta': {
        id: 'x-ai/grok-3-beta',
        name: 'Grok 3 Beta',
        provider: 'xAI',
        maxTokens: 131072,
        supportsImages: false
      },
      'llama-3.3-70b': {
        id: 'meta-llama/llama-3.3-70b-instruct',
        name: 'Llama 3.3 70B',
        provider: 'Meta',
        maxTokens: 8192,
        supportsImages: false
      }
    };
  }

  async refinePrompt(userPrompt, systemPrompt, selectedModels) {
    const results = {};
    const errors = {};

    // Process each selected model
    for (const modelKey of selectedModels) {
      const model = this.constructor.getAvailableModels()[modelKey];
      if (!model) {
        errors[modelKey] = `Model ${modelKey} not found`;
        continue;
      }

      try {
        const refinedPrompt = await this.callLLMWithRetry(
          model.id,
          userPrompt,
          systemPrompt,
          model.maxTokens
        );
        results[modelKey] = {
          model: model.name,
          provider: model.provider,
          refinedPrompt,
          timestamp: new Date().toISOString()
        };
      } catch (error) {
        console.error(`Failed to refine prompt with ${model.name} (${modelKey}):`, error.message);
        errors[modelKey] = {
          message: error.message,
          model: model.name,
          provider: model.provider,
          timestamp: new Date().toISOString()
        };
      }
    }

    return { results, errors };
  }

  async callLLMWithRetry(modelId, userPrompt, systemPrompt, maxTokens) {
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.callLLM(modelId, userPrompt, systemPrompt, maxTokens);
      } catch (error) {
        lastError = error;
        
        // Check if it's a retryable error
        if (this.isRetryableError(error)) {
          if (attempt < this.maxRetries) {
            // Wait before retrying (exponential backoff)
            const delay = this.retryDelay * Math.pow(2, attempt - 1);
            await this.sleep(delay);
            continue;
          }
        }
        
        // Non-retryable error or max retries reached
        throw error;
      }
    }

    throw lastError;
  }

  async callLLM(modelId, userPrompt, systemPrompt, maxTokens) {
    const messages = [];
    
    if (systemPrompt) {
      messages.push({
        role: 'system',
        content: systemPrompt
      });
    }
    
    messages.push({
      role: 'user',
      content: userPrompt
    });

    const response = await axios.post(
      `${this.baseUrl}/chat/completions`,
      {
        model: modelId,
        messages,
        max_tokens: Math.min(maxTokens, 4000), // Limit for refinement
        temperature: 0.7,
        top_p: 0.9
      },
      {
        headers: {
          'Authorization': `Bearer ${this.openRouterApiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'Prompt Engine'
        },
        timeout: 30000 // 30 second timeout
      }
    );

    if (response.data && response.data.choices && response.data.choices[0]) {
      return response.data.choices[0].message.content.trim();
    } else {
      throw new Error('Invalid response format from LLM');
    }
  }

  isRetryableError(error) {
    if (!error.response) {
      // Network error, retry
      return true;
    }

    const status = error.response.status;
    
    // Retry on 429 (rate limit), 5xx (server errors), and some 4xx errors
    return status === 429 || 
           status >= 500 || 
           status === 408 || // Request timeout
           status === 413;   // Payload too large
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Get model pricing information
  async getModelPricing() {
    try {
      const response = await axios.get(`${this.baseUrl}/models`, {
        headers: {
          'Authorization': `Bearer ${this.openRouterApiKey}`,
          'Content-Type': 'application/json'
        }
      });

      return response.data.data;
    } catch (error) {
      console.error('Error fetching model pricing:', error);
      return [];
    }
  }

  // Validate if a model supports image inputs
  supportsImageInput(modelKey) {
    const model = this.constructor.getAvailableModels()[modelKey];
    return model ? model.supportsImages : false;
  }

  // Enhanced system prompt for video prompt refinement
  static getVideoRefinementSystemPrompt() {
    return `You are an expert video prompt engineer specializing in AI video generation. Your task is to enhance and refine user prompts to create better video generation prompts for AI video models like Runway, Pika Labs, and similar services.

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

Example transformation:
Input: "a cat running in fields"
Output: "A majestic orange tabby cat sprinting gracefully through a vast, sun-drenched meadow. The camera follows the cat with a smooth tracking shot at eye level, capturing every detail of its fluid movement. Golden hour lighting bathes the scene in warm, cinematic tones, with long shadows stretching across the lush green grass. Wildflowers in vibrant purples, yellows, and whites sway gently in the breeze, creating a dynamic foreground. The cat's fur glistens in the sunlight as it leaps over tufts of grass, its tail held high with excitement. In the background, rolling hills fade into a soft-focus horizon under a clear blue sky dotted with fluffy white clouds. The overall mood is joyful and free-spirited, with a color palette of warm earth tones and natural greens. Cinematic 16:9 aspect ratio, 4K resolution, smooth motion blur, shallow depth of field focusing on the cat."

Remember: Focus on creating detailed, cinematic video descriptions that AI video generation models can interpret and execute effectively.`;
  }
}

// Export both the instance and the class to allow access to static methods
const llmServiceInstance = new LLMService();
module.exports = llmServiceInstance;
module.exports.LLMService = LLMService;
