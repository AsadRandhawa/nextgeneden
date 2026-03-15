const axios = require('axios');

class ImageDescriptionService {
  static async describeImage(imageData) {
    try {
      // Check if OpenAI API key is available
      if (!process.env.OPENAI_API_KEY) {
        console.warn('OPENAI_API_KEY not found, using fallback description');
        return {
          success: true,
          description: 'A detailed image with good composition, lighting, and visual appeal suitable for AI image generation',
          fallback: true
        };
      }

      // Convert base64 image to proper format for API
      const base64Image = imageData.replace(/^data:image\/[a-z]+;base64,/, '');
      
      // Using OpenAI Vision API for image description
      const response = await axios.post('https://api.openai.com/v1/chat/completions', {
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Please provide a detailed, descriptive prompt for image generation based on this image. Focus on visual elements, style, composition, lighting, colors, and mood. Make it suitable for AI image generation models. Be specific and detailed.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`
                }
              }
            ]
          }
        ],
        max_tokens: 500,
        temperature: 0.7
      }, {
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000 // 30 second timeout
      });

      const description = response.data.choices[0].message.content;
      return {
        success: true,
        description: description.trim()
      };

    } catch (error) {
      console.error('Image description error:', error);
      
      // Provide different fallback descriptions based on error type
      let fallbackDescription = 'A detailed image with good composition and lighting';
      
      if (error.response?.status === 401) {
        console.warn('OpenAI API key invalid or missing');
        fallbackDescription = 'A high-quality image with excellent composition, lighting, and visual appeal suitable for AI image generation';
      } else if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        console.warn('OpenAI API request timed out');
        fallbackDescription = 'A well-composed image with balanced lighting and appealing visual elements';
      } else if (error.response?.status >= 500) {
        console.warn('OpenAI API server error');
        fallbackDescription = 'A detailed image with good composition, lighting, and visual quality';
      }
      
      return {
        success: true,
        description: fallbackDescription,
        error: error.message,
        fallback: true
      };
    }
  }

  // Alternative method using a different LLM service
  static async describeImageWithClaude(imageData) {
    try {
      const base64Image = imageData.replace(/^data:image\/[a-z]+;base64,/, '');
      
      const response = await axios.post('https://api.anthropic.com/v1/messages', {
        model: 'claude-3-sonnet-20240229',
        max_tokens: 500,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Please provide a detailed, descriptive prompt for image generation based on this image. Focus on visual elements, style, composition, lighting, colors, and mood. Make it suitable for AI image generation models. Be specific and detailed.'
              },
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/jpeg',
                  data: base64Image
                }
              }
            ]
          }
        ]
      }, {
        headers: {
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        }
      });

      const description = response.data.content[0].text;
      return {
        success: true,
        description: description.trim()
      };

    } catch (error) {
      console.error('Claude image description error:', error);
      return {
        success: false,
        description: 'A detailed image with good composition and lighting',
        error: error.message
      };
    }
  }

  // Method to enhance existing prompts with image analysis
  static async enhancePromptWithImage(prompt, imageData) {
    try {
      const base64Image = imageData.replace(/^data:image\/[a-z]+;base64,/, '');
      
      const response = await axios.post('https://api.openai.com/v1/chat/completions', {
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Based on this image and the existing prompt: "${prompt}", please enhance and refine the prompt to better match the visual style, composition, and elements shown in the image. Keep the original intent but make it more specific and detailed.`
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`
                }
              }
            ]
          }
        ],
        max_tokens: 400,
        temperature: 0.5
      }, {
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      const enhancedPrompt = response.data.choices[0].message.content;
      return {
        success: true,
        enhancedPrompt: enhancedPrompt.trim()
      };

    } catch (error) {
      console.error('Prompt enhancement error:', error);
      return {
        success: false,
        enhancedPrompt: prompt, // Return original prompt if enhancement fails
        error: error.message
      };
    }
  }

  // Method to analyze image style and suggest model preferences
  static async analyzeImageStyle(imageData) {
    try {
      const base64Image = imageData.replace(/^data:image\/[a-z]+;base64,/, '');
      
      const response = await axios.post('https://api.openai.com/v1/chat/completions', {
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Analyze this image and suggest which AI image generation model would work best for creating similar images. Consider factors like style, realism, artistic quality, and technical characteristics. Return a JSON object with model recommendation and reasoning.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`
                }
              }
            ]
          }
        ],
        max_tokens: 300,
        temperature: 0.3
      }, {
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      const analysis = response.data.choices[0].message.content;
      return {
        success: true,
        analysis: analysis.trim()
      };

    } catch (error) {
      console.error('Style analysis error:', error);
      return {
        success: false,
        analysis: 'Unable to analyze image style',
        error: error.message
      };
    }
  }
}

module.exports = ImageDescriptionService;
