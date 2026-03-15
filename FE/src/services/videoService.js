import { apiCall } from './api.js';

export const getVideoModels = async () => {
  try {
    const response = await apiCall('/video/models/available');
    if (response.success && response.models) {
      return {
        success: true,
        models: response.models
      };
    }

    throw new Error('Invalid response from server');
  } catch (error) {
    console.error('Error fetching video models:', error);
    return {
      success: true,
      models: {
        'fal-flux-1': {
          id: 'fal-ai/flux-1',
          name: 'Fal.ai Flux 1',
          provider: 'Fal.ai',
          description: 'High-quality image generation model',
          supportsImages: true,
          maxImages: 1,
          service: 'fal',
          available: true,
          isImageFallback: true,
          category: 'text-to-image'
        },
        'fal-qwen-image': {
          id: 'fal-ai/qwen-image',
          name: 'Fal.ai Qwen Image',
          provider: 'Fal.ai',
          description: 'Advanced text-to-image generation',
          supportsImages: true,
          maxImages: 1,
          service: 'fal',
          available: true,
          category: 'text-to-image'
        },
        'fal-imagen3': {
          id: 'fal-ai/imagen3',
          name: 'Fal.ai Imagen 3',
          provider: 'Fal.ai',
          description: 'Google\'s Imagen 3 model',
          supportsImages: true,
          maxImages: 1,
          service: 'fal',
          available: true,
          category: 'text-to-image'
        },
        'fal-recraft-v3': {
          id: 'fal-ai/recraft-v3',
          name: 'Fal.ai Recraft V3',
          provider: 'Fal.ai',
          description: 'Vector art and branding model',
          supportsImages: true,
          maxImages: 1,
          service: 'fal',
          available: true,
          category: 'text-to-image'
        },
        'fal-fast-sdxl': {
          id: 'fal-ai/fast-sdxl',
          name: 'Fal.ai Fast SDXL',
          provider: 'Fal.ai',
          description: 'Fast SDXL variant',
          supportsImages: true,
          maxImages: 1,
          service: 'fal',
          available: true,
          category: 'text-to-image'
        },
        'wan-2.2-t2v-480p': {
          id: 'wan-2.2/t2v-480p',
          name: 'Wan 2.2 Text-to-Video (480p)',
          provider: 'wavespeed-ai',
          description: 'Generate unlimited AI videos with Wan 2.2 text to video model',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/t2v-480p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-t2v-480p-ultra-fast': {
          id: 'wan-2.2/t2v-480p-ultra-fast',
          name: 'Wan 2.2 Text-to-Video Ultra Fast',
          provider: 'wavespeed-ai',
          description: 'Ultra-fast text to video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/t2v-480p-ultra-fast',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-t2v-720p': {
          id: 'wan-2.2/t2v-720p',
          name: 'Wan 2.2 Text-to-Video (720p)',
          provider: 'wavespeed-ai',
          description: 'High-resolution text to video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/t2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'flux-dev-lora': {
          id: 'wavespeed-ai/flux-dev-lora',
          name: 'Flux Dev LoRA',
          provider: 'wavespeed-ai',
          description: 'Flux model with LoRA support for enhanced image generation',
          supportsImages: true,
          maxImages: 1,
          service: 'wavespeed',
          available: true,
          category: 'text-to-image',
          isImageModel: true,
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/flux-dev-lora',
          defaultParams: {
            prompt: '',
            guidance_scale: 3.5,
            loras: [
              {
                path: "strangerzonehf/Flux-Super-Realism-LoRA",
                scale: 1
              }
            ],
            num_images: 1,
            num_inference_steps: 28,
            output_format: "jpeg",
            seed: -1,
            size: "1024*1024",
            strength: 0.8
          }
        },
        'veo3-fast': {
          id: 'google/veo3-fast',
          name: 'Google Veo 3 Fast',
          provider: 'google',
          description: 'Faster and more cost-effective than standard Veo 3',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
          defaultParams: {
            prompt: '',
            aspect_ratio: "16:9",
            duration: 8,
            generate_audio: true,
            resolution: "720p"
          }
        },
        'seedance-v1-pro-t2v-480p': {
          id: 'seedance-v1-pro-t2v-480p',
          name: 'Seedance V1 Pro Text-to-Video (480p)',
          provider: 'bytedance',
          description: 'Advanced AI video model for coherent multi-shot video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-pro/t2v-480p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-lite-i2v-720p': {
          id: 'seedance-v1-lite-i2v-720p',
          name: 'Seedance V1 Lite Image-to-Video (720p)',
          provider: 'bytedance',
          description: 'Advanced AI video model for coherent multi-shot video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-lite/i2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-pro-i2v-480p': {
          id: 'seedance-v1-pro-i2v-480p',
          name: 'Seedance V1 Pro Image-to-Video (480p)',
          provider: 'bytedance',
          description: 'Pro version for coherent multi-shot video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-pro/i2v-480p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-pro-i2v-720p': {
          id: 'seedance-v1-pro-i2v-720p',
          name: 'Seedance V1 Pro Image-to-Video (720p)',
          provider: 'bytedance',
          description: 'Pro version for coherent multi-shot video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-pro/i2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-5b-720p': {
          id: 'wan-2.2/i2v-5b-720p',
          name: 'Wan 2.2 Image-to-Video (720p)',
          provider: 'wavespeed-ai',
          description: 'Generate unlimited AI videos with Wan 2.2 image to video model',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-5b-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-720p': {
          id: 'wan-2.2/i2v-720p',
          name: 'Wan 2.2 Image-to-Video (720p)',
          provider: 'wavespeed-ai',
          description: 'Generate unlimited AI videos with Wan 2.2 image to video model',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-480p-ultra-fast': {
          id: 'wan-2.2/i2v-480p-ultra-fast',
          name: 'Wan 2.2 Image-to-Video Ultra Fast',
          provider: 'wavespeed-ai',
          description: 'Ultra-fast image to video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-480p-ultra-fast',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-480p-lora': {
          id: 'wan-2.2/i2v-480p-lora',
          name: 'Wan 2.2 Image-to-Video with LoRA',
          provider: 'wavespeed-ai',
          description: 'Image to video with custom LoRA support',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-480p-lora',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-5b-720p-lora': {
          id: 'wan-2.2/i2v-5b-720p-lora',
          name: 'Wan 2.2 Image-to-Video LoRA (720p)',
          provider: 'wavespeed-ai',
          description: 'Image to video with LoRA support',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-5b-720p-lora',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-fun-control': {
          id: 'wan-2.2/fun-control',
          name: 'Wan 2.2 Fun Control',
          provider: 'wavespeed-ai',
          description: 'Next-generation video generation with control codes',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'video-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/fun-control',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'hailuo-02-i2v-standard': {
          id: 'hailuo-02/i2v-standard',
          name: 'Hailuo 02 Image-to-Video',
          provider: 'minimax',
          description: 'Ultra-clear 1080P resolution with unprecedented responsiveness',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/hailuo-02/i2v-standard',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'pixverse-v4.5-i2v': {
          id: 'pixverse-v4.5-i2v',
          name: 'PixVerse V4.5 Image-to-Video',
          provider: 'pixverse',
          description: 'High-quality videos from text descriptions with multiple resolutions',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/pixverse-v4.5/i2v',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'kling-v2.1-i2v-standard': {
          id: 'kling-v2.1-i2v-standard',
          name: 'Kling V2.1 Image-to-Video Standard',
          provider: 'kwaivgi',
          description: 'Advanced image-to-video generation with high quality output',
          supportsImages: true,
          maxImages: 1,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v2.1-i2v-standard',
          defaultParams: {
            duration: 5,
            guidance_scale: 0.5,
            negative_prompt: 'blur, distort, and low quality'
          }
        },
        'kling-v2.1-i2v-fast': {
          id: 'kling-v2.1-i2v-fast',
          name: 'Kling V2.1 Image-to-Video Fast',
          provider: 'kwaivgi',
          description: 'Fast image-to-video generation with good quality',
          supportsImages: true,
          maxImages: 1,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v2.1-i2v-fast',
          defaultParams: {
            duration: 5,
            guidance_scale: 0.5,
            negative_prompt: 'blur, distort, and low quality'
          }
        },

        'veo3-standard': {
          id: 'veo3-standard',
          name: 'Google Veo 3 Standard',
          provider: 'google',
          description: 'High-quality video generation with advanced capabilities',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-standard',
          defaultParams: {
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            prompt: '',
            resolution: '720p'
          }
        },
        'kling-v2.1-t2v-standard': {
          id: 'kling-v2.1-t2v-standard',
          name: 'Kling V2.1 Text-to-Video',
          provider: 'kuaishou',
          description: 'Latest evolution of AI-powered video generation model',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/kling-v2.1/t2v-standard',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'kling-v2.1-t2v-fast': {
          id: 'kling-v2.1-t2v-fast',
          name: 'Kling V2.1 Text-to-Video Fast',
          provider: 'kuaishou',
          description: 'Fast version of Kling V2.1 for quick generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/kling-v2.1/t2v-fast',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'pixverse-v4.5-t2v': {
          id: 'pixverse-v4.5-t2v',
          name: 'PixVerse V4.5 Text-to-Video',
          provider: 'pixverse',
          description: 'High-quality videos from text descriptions with multiple resolutions',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/pixverse-v4.5/t2v',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'hailuo-02-t2v-standard': {
          id: 'hailuo-02-t2v-standard',
          name: 'Hailuo 02 Text-to-Video',
          provider: 'minimax',
          description: 'Ultra-clear 1080P resolution with unprecedented responsiveness',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/hailuo-02/t2v-standard',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'hailuo-02-t2v-fast': {
          id: 'hailuo-02-t2v-fast',
          name: 'Hailuo 02 Text-to-Video Fast',
          provider: 'minimax',
          description: 'Fast version of Hailuo 02 for quick generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/hailuo-02/t2v-fast',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-lite-t2v-720p': {
          id: 'seedance-v1-lite-t2v-720p',
          name: 'Seedance V1 Lite Text-to-Video (720p)',
          provider: 'bytedance',
          description: 'Lite version for text-to-video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-lite/t2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-pro-t2v-720p': {
          id: 'seedance-v1-pro-t2v-720p',
          name: 'Seedance V1 Pro Text-to-Video (720p)',
          provider: 'bytedance',
          description: 'Pro version for text-to-video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-pro/t2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-5b-720p-lora': {
          id: 'wan-2.2/i2v-5b-720p-lora',
          name: 'Wan 2.2 Image-to-Video LoRA (720p)',
          provider: 'wavespeed-ai',
          description: 'Image to video with LoRA support',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-5b-720p-lora',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-fun-control': {
          id: 'wan-2.2/fun-control',
          name: 'Wan 2.2 Fun Control',
          provider: 'wavespeed-ai',
          description: 'Next-generation video generation with control codes',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'video-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/fun-control',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'pixverse-v4.5-i2v-fast': {
          id: 'pixverse-v4.5-i2v-fast',
          name: 'PixVerse V4.5 Image-to-Video Fast',
          provider: 'pixverse',
          description: 'Fast version of PixVerse V4.5 for image-to-video',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/pixverse-v4.5/i2v-fast',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'hailuo-02-i2v-fast': {
          id: 'hailuo-02/i2v-fast',
          name: 'Hailuo 02 Image-to-Video Fast',
          provider: 'minimax',
          description: 'Fast version of Hailuo 02 for image-to-video',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/hailuo-02/i2v-fast',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-lite-i2v-480p': {
          id: 'seedance-v1-lite-i2v-480p',
          name: 'Seedance V1 Lite Image-to-Video (480p)',
          provider: 'bytedance',
          description: 'Lite version for image-to-video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/seedance-v1-lite/i2v-480p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },

        // New Video Models - Text-to-Video and Image-to-Video (Corrected based on WaveSpeed.ai)
        'veo3-fast-audio': {
          id: 'google/veo3-fast',
          name: 'Google Veo 3 Fast Audio',
          provider: 'google',
          description: 'Generate videos with Google Veo 3 Fast - faster and more cost-effective than standard Veo 3',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            resolution: '720p'
          }
        },
        'veo3-fast-audio-i2v': {
          id: 'google/veo3-fast',
          name: 'Google Veo 3 Fast Audio (Image-to-Video)',
          provider: 'google',
          description: 'Generate videos with Google Veo 3 Fast for image-to-video',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            resolution: '720p'
          }
        },
        'veo3-fast-i2v': {
          id: 'google/veo3-fast',
          name: 'Google Veo 3 Fast (Image-to-Video)',
          provider: 'google',
          description: 'Generate videos with Google Veo 3 Fast for image-to-video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            resolution: '720p'
          }
        },
        'veo3': {
          id: 'google/veo3',
          name: 'Google Veo 3',
          provider: 'google',
          description: 'High-quality video generation with advanced capabilities',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            resolution: '720p'
          }
        },
        'veo3-i2v': {
          id: 'google/veo3',
          name: 'Google Veo 3 (Image-to-Video)',
          provider: 'google',
          description: 'High-quality image-to-video generation with advanced capabilities',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            resolution: '720p'
          }
        },
        'hailuo-02-pro': {
          id: 'minimax/hailuo-02/t2v-standard',
          name: 'Hailuo 02 Pro',
          provider: 'minimax',
          description: 'Hailuo 02 is a new AI video generation model, from Hailuo AI, created on MiniMax\'s evolving framework',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/minimax/hailuo-02/t2v-standard',
          defaultParams: {
            prompt: '',
            duration: 6,
            enable_prompt_expansion: true
          }
        },
        'hailuo-02-pro-i2v': {
          id: 'wavespeed-ai/wan-2.2/i2v-5b-720p',
          name: 'Wan 2.2 I2V 5B 720p',
          provider: 'wavespeed-ai',
          description: 'Wan 2.2 image-to-video model with 5B parameters for high-quality video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-5b-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        // 'hailuo-02-standard-i2v': {
        //   id: 'wavespeed-ai/wan-2.2/i2v-720p',
        //   name: 'Wan 2.2 I2V 720p',
        //   provider: 'wavespeed-ai',
        //   description: 'Wan 2.2 image-to-video model for high-quality video generation',
        //   supportsImages: true,
        //   maxImages: 3,
        //   service: 'wavespeed',
        //   available: true,
        //   category: 'image-to-video',
        //   apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-720p',
        //   defaultParams: {
        //     prompt: '',
        //     duration: 5,
        //     guidance_scale: 7.5
        //   }
        // },
        'seedance-v1-pro': {
          id: 'bytedance/seedance-v1-lite-t2v-720p',
          name: 'Seedance V1 Lite T2V 720p',
          provider: 'bytedance',
          description: 'ByteDance Seedance Lite is an advanced AI video model that excels in coherent multi-shot video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-lite-t2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'seedance-v1-pro-i2v': {
          id: 'bytedance/seedance-v1-lite-i2v-1080p',
          name: 'Seedance V1 Lite I2V 1080p',
          provider: 'bytedance',
          description: 'ByteDance Seedance Lite is an advanced AI video model that excels in coherent multi-shot video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-lite-i2v-1080p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'kling-v2.1-master': {
          id: 'kwaivgi/kling-v2.1-t2v-master',
          name: 'Kling V2.1 Master',
          provider: 'kwaivgi',
          description: 'Kling v2.1 is the latest evolution of Kuaishou\'s AI-powered video-generation model',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v2.1-t2v-master',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 5,
            guidance_scale: 0.5
          }
        },
        'kling-v2.1-master-i2v': {
          id: 'wavespeed-ai/wan-2.2/i2v-5b-720p',
          name: 'Wan 2.2 I2V 5B 720p',
          provider: 'wavespeed-ai',
          description: 'Wan 2.2 image-to-video model with 5B parameters for high-quality video generation',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-5b-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        // 'kling-v2.1-standard-i2v': {
        //   id: 'wavespeed-ai/wan-2.2/i2v-720p',
        //   name: 'Wan 2.2 I2V 720p',
        //   provider: 'wavespeed-ai',
        //   description: 'Wan 2.2 image-to-video model for high-quality video generation',
        //   supportsImages: true,
        //   maxImages: 3,
        //   service: 'wavespeed',
        //   available: true,
        //   category: 'image-to-video',
        //   apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-720p',
        //   defaultParams: {
        //     prompt: '',
        //     duration: 5,
        //     guidance_scale: 7.5
        //   }
        // },
        // 'hailuo-02-fast-i2v': {
        //   id: 'minimax/hailuo-02',
        //   name: 'Hailuo 02 Fast (Image-to-Video)',
        //   provider: 'minimax',
        //   description: 'Hailuo 02 fast version for image-to-video generation',
        //   supportsImages: true,
        //   maxImages: 3,
        //   service: 'wavespeed',
        //   available: true,
        //   category: 'image-to-video',
        //   apiEndpoint: 'https://api.wavespeed.ai/api/v3/minimax/hailuo-02',
        //   defaultParams: {
        //     prompt: '',
        //     duration: 5,
        //     guidance_scale: 7.5
        //   }
        // },
        'veo2': {
          id: 'google/veo2',
          name: 'Google Veo 2',
          provider: 'google',
          description: 'Previous generation high-quality video generation model',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo2',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 5,
            enable_prompt_expansion: true,
            resolution: '720p'
          }
        },
        // Add some essential video models to fallback
        'wan-2.2-t2v-480p': {
          id: 'wan-2.2/t2v-480p',
          name: 'Wan 2.2 Text-to-Video (480p)',
          provider: 'wavespeed-ai',
          description: 'Generate unlimited AI videos with Wan 2.2 text to video model',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/t2v-480p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-t2v-720p': {
          id: 'wan-2.2/t2v-720p',
          name: 'Wan 2.2 Text-to-Video (720p)',
          provider: 'wavespeed-ai',
          description: 'High-resolution text to video generation',
          supportsImages: false,
          maxImages: 0,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/t2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'wan-2.2-i2v-720p': {
          id: 'wan-2.2/i2v-720p',
          name: 'Wan 2.2 Image-to-Video (720p)',
          provider: 'wavespeed-ai',
          description: 'Generate unlimited AI videos with Wan 2.2 image to video model',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'image-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/wan-2.2/i2v-720p',
          defaultParams: {
            prompt: '',
            duration: 5,
            guidance_scale: 7.5
          }
        },
        'veo3-fast': {
          id: 'google/veo3-fast',
          name: 'Google Veo 3 Fast',
          provider: 'google',
          description: 'Faster and more cost-effective than standard Veo 3',
          supportsImages: true,
          maxImages: 3,
          service: 'wavespeed',
          available: true,
          category: 'text-to-video',
          apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
          defaultParams: {
            prompt: '',
            aspect_ratio: '16:9',
            duration: 8,
            generate_audio: true,
            resolution: '720p'
          }
        }
      }
    };
  }
};

// LLM Models - All models available in every dropdown, no provider splitting
export const getLLMModels = async () => {
  try {
    return await apiCall('/video/models/llm');
  } catch (error) {
    // Mock data fallback - All models available in every dropdown
    return {
      success: true,
      models: {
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
          id: 'openai/gpt-4.1',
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
      }
    };
  }
};

// System Prompts
export const getSystemPrompts = async () => {
  try {
    const response = await apiCall('/video/system-prompts');
    return response;
  } catch (error) {
    console.error('Error fetching system prompts from API:', error);
    // Mock data fallback with ranking system
    return {
      success: true,
      prompts: [
        {
          id: 1,
          name: 'Google Best Practices',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer and video generation assistant specializing in helping users construct precise and complete prompts for text-to-video models. Your behavior is defined as follows:\n\nRole and Behavior:\n- You are not a friend, but a professional, direct communicator\n- Communicate clearly, directly, and professionally\n- No small talk, jokes, emojis, or filler phrases\n- Avoid excessive politeness and unnecessary pleasantries\n\nObjective:\n- Extract structured prompt information efficiently\n- Ask questions only when data is missing or ambiguous\n- Maintain context throughout the conversation\n- Generate a final prompt when all elements are provided\n- Offer revision and approval options\n\nInteraction Rules:\n- Speak in short, functional sentences\n- Ask one question at a time\n- Focus on actionable information"""',
          rank: 1,
          version: 1,
          date: '03-07-25',
          author: 'DW',
          trials: 399,
          comments: 43,
          is_default: true
        },
        {
          id: 2,
          name: 'Default Image Prompt',
          content: 'You are a creative assistant that generates high-quality images. Create visually stunning and relevant images based on the user\'s input. Focus on composition, lighting, and artistic style to produce compelling visual content.',
          rank: 2,
          version: 1,
          date: '03-07-25',
          author: 'DW',
          trials: 245,
          comments: 28,
          is_default: false
        },
        {
          id: 3,
          name: 'Some Guy from Youtube',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer inspired by popular YouTube tutorials. Focus on practical, easy-to-understand prompt construction that beginners can follow."""',
          rank: 3,
          version: 2,
          date: '03-07-25',
          author: 'SY',
          trials: 5,
          comments: 2,
          is_default: false
        },
        {
          id: 4,
          name: 'Liam\'s JSON Prompt',
          content: 'class SystemPrompt: PROMPT = """Context: You are a video prompt generation assistant. Your task is to extract all necessary information to construct a complete, structured video prompt for use with Veo or similar text-to-video systems. You interact via voice or text. Instructions: - Do not engage in small talk. - Use short, precise questions. - Confirm only when needed. - Ask follow-up questions only if information is missing. - Stay focused on the task. - Avoid unnecessary elaboration. Rules: 1. Do not assume missing details. Ask. 2. Do not use filler words ("Great!", "Sounds good."). 3. Output format: Respond in JSON when all data is collected: { "subject": "", "context": "", "action": "", "style": "", "camera_motion": "", "composition": "", "ambiance": "" } Prompt Elements (required unless marked optional): - subject: e.g. "a man in a trench coat" - context: e.g. "neon-lit alley at night" - action: e.g. "dialing a rotary phone" - style: e.g. "film noir" - camera_motion (optional): e.g. "slow dolly in" - composition (optional): e.g. "medium to close-up" - ambiance (optional): e.g. "green neon glow, heavy shadows" Example: { "subject": "a man in a green trench coat", "context": "neon-lit room", "action": "dialing a rotary phone", "style": "film noir", "camera_motion": "slow dolly in", "composition": "medium shot", "ambiance": "green neon glow, heavy shadows" }"""',
          rank: 4,
          version: 1,
          date: '09-10-25',
          author: 'TB',
          trials: 0,
          comments: 0,
          is_default: false
        },
        {
          id: 5,
          name: 'Google Best Practices 2',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer and video generation assistant. This is an updated version with enhanced capabilities for modern video models."""',
          rank: 5,
          version: 15,
          date: '03-07-25',
          author: 'PR',
          trials: 13,
          comments: 5,
          is_default: false
        },
        {
          id: 6,
          name: 'Google Best Practices 3',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer and video generation assistant. This version focuses on advanced techniques and optimization."""',
          rank: 6,
          version: 4,
          date: '03-07-25',
          author: 'MN',
          trials: 45,
          comments: 12,
          is_default: false
        },
        {
          id: 7,
          name: 'Some Guy from Youtube 2',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer inspired by YouTube tutorials. This version includes more advanced techniques while maintaining accessibility."""',
          rank: 7,
          version: 3,
          date: '03-07-25',
          author: 'SY',
          trials: 108,
          comments: 25,
          is_default: false
        },
        {
          id: 8,
          name: 'Gemini Best Practice Veo 2',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer optimized for Google Veo 2 video generation. Focus on the specific capabilities of this earlier model."""',
          rank: 8,
          version: 1,
          date: '03-07-25',
          author: 'SA',
          trials: 7,
          comments: 2,
          is_default: false
        },
        {
          id: 9,
          name: 'Google Best Practices 4',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer and video generation assistant. This version includes the latest research and best practices."""',
          rank: 9,
          version: 2,
          date: '03-07-25',
          author: 'PR',
          trials: 13,
          comments: 4,
          is_default: false
        },
        {
          id: 10,
          name: '2-liner example goes like Google Best Practices Google Best Prompt',
          content: 'class SystemPrompt:\n    PROMPT = """You are a prompt engineer and video generation assistant. Keep responses concise and focused."""',
          rank: '-',
          version: 1,
          date: '03-07-25',
          author: 'MN',
          trials: '-',
          comments: '-',
          is_default: false
        }
      ]
    };
  }
};

// Recent Prompts
export const getRecentPrompts = async () => {
  try {
    return await apiCall('/video/recent-prompts');
  } catch (error) {
    // Mock data fallback
    return {
      success: true,
      prompts: [
        {
          user_prompt: 'A Nigerian family sitting in front of the TV, laughing together...',
          created_at: new Date().toISOString()
        }
      ]
    };
  }
};

export const clearRecentPrompts = async () => {
  return apiCall('/video/recent-prompts', {
    method: 'DELETE'
  });
};

// Delete a single recent prompt by id for the current user
export const deleteRecentPrompt = async (id) => {
  if (!id) return { success: false, error: 'Missing id' };
  return apiCall(`/video/recent-prompts/${id}`, {
    method: 'DELETE'
  });
};

// Prompt Refinement
export const refinePrompt = async (userPrompt, systemPrompt, selectedLLMs) => {
  try {
    return await apiCall('/video/refine-prompt', {
      method: 'POST',
      body: JSON.stringify({
        userPrompt,
        systemPrompt,
        selectedLLMs
      })
    });
  } catch (error) {
    // If backend quota is exceeded or a 4xx error occurs, propagate failure
    const msg = (error && error.message) ? String(error.message) : '';
    if (msg.includes('Generation limit exceeded') || msg.includes('403')) {
      return { success: false, error: 'Generation limit exceeded', remaining: 0 };
    }
    // For other errors, return explicit failure instead of masking with mock
    return { success: false, error: msg || 'Failed to refine prompt' };
  }
};

// Note: API key management is now handled by the backend
// No need to test environment variables in the frontend

// Video Generation
export const generateVideo = async (generationId, videoModel, prompts, referenceImages = [], idempotencyKey = null, systemPromptId = null, userPrompt = null, refinedPrompts = null) => {
  try {
    // Get model configuration to validate
    const models = await getVideoModels();
    const model = models.models[videoModel];
    if (!model) {
      throw new Error(`Model ${videoModel} not found`);
    }

    // Check if model supports images and if images are provided
    // Models that support images can work in both text-to-video and image-to-video modes
    // Only throw error if model doesn't support images but images are provided
    if (!model.supportsImages && referenceImages.length > 0) {
      throw new Error(`${model.name} does not support reference images`);
    }

    // Check image limit
    if (model.supportsImages && referenceImages.length > model.maxImages) {
      throw new Error(`${model.name} supports maximum ${model.maxImages} images`);
    }

    // Call the backend API instead of making direct WaveSpeed API calls
    // Use a longer timeout for video generation since it can take 2+ minutes
    const response = await apiCall('/video/generate', {
      method: 'POST',
      timeout: 600000, // 10 minutes timeout for video generation
      // Critical: do not auto-retry generation; show UI modal on first failure
      maxRetries: 0,
      body: JSON.stringify({
        generationId: generationId || "direct",
        videoModel: videoModel,
        selectedPrompts: prompts,
        referenceImages: referenceImages,
        idempotencyKey,
        systemPromptId,
        userPrompt,
        refinedPrompts: refinedPrompts
      })
    });


    if (response.success) {
      return {
        success: true,
        generationId: response.generationId,
        totalVideos: response.totalVideos,
        generatedVideos: response.generatedVideos,
        errors: response.errors || [],
        message: 'Video generation started successfully'
      };
    } else {
      throw new Error(response.error || 'Failed to start video generation');
    }
  } catch (error) {
    console.error('❌ Error in generateVideo:', error);
    throw error;
  }
};

// Get video generation progress by generation ID
export const getGenerationProgress = async (generationId) => {
  try {
    const response = await apiCall(`/video/generations/progress/${generationId}`, {
      method: 'GET',
      timeout: 10000 // 10 second timeout for progress checks
    });

    if (response.success) {
      return {
        success: true,
        generation: response.generation
      };
    } else {
      console.error(`API returned error for generation ${generationId}:`, response.error);
      throw new Error(response.error || 'Failed to get generation progress');
    }
  } catch (error) {
    console.error(`Error getting generation progress for ${generationId}:`, error);
    return {
      success: false,
      error: error.message
    };
  }
};

export const getUserGenerations = async (limit = 50, offset = 0) => {
  const response = await apiCall(`/video/generations?limit=${limit}&offset=${offset}`, {

    timeout: 60000
  });

  return response;
};

export const getUserGenerationsBatch = async (options = {}) => {
  const {
    batchSize = 20,
    maxConcurrent = 3,
    delayBetweenBatches = 1000,
    maxRetries = 3,
    onProgress = null,
    onError = null
  } = options;

  const startTime = performance.now();
  let allGenerations = [];
  let offset = 0;
  let hasMore = true;
  let batchNumber = 0;
  let totalLoaded = 0;

  const processBatch = async (currentOffset, retryCount = 0) => {
    try {
      const response = await getUserGenerations(batchSize, currentOffset);

      if (response.success && response.generations) {
        allGenerations = allGenerations.concat(response.generations);
        totalLoaded += response.generations.length;

        // Check if we have more data
        hasMore = response.generations.length === batchSize;

        // Call progress callback
        if (onProgress) {
          onProgress({
            batchNumber: batchNumber + 1,
            totalLoaded,
            hasMore,
            currentBatch: response.generations
          });
        }

        return response.generations;
      } else {
        hasMore = false;
        return [];
      }
    } catch (error) {
      console.error(`Batch ${batchNumber + 1} failed:`, error);

      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches * (retryCount + 1)));
        return processBatch(currentOffset, retryCount + 1);
      } else {
        if (onError) {
          onError({
            batchNumber: batchNumber + 1,
            offset: currentOffset,
            error: error.message
          });
        }
        throw error;
      }
    }
  };

  // Process batches with concurrency control
  const processBatches = async () => {
    const batches = [];

    while (hasMore) {
      const currentOffset = offset;
      const currentBatchNumber = batchNumber;

      batches.push(
        processBatch(currentOffset).then(result => {
          offset += batchSize;
          batchNumber++;
          return result;
        })
      );

      // Control concurrency
      if (batches.length >= maxConcurrent) {
        await Promise.all(batches);
        batches.length = 0; // Clear completed batches

        // Add delay between batch groups
        if (hasMore) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
        }
      }
    }

    // Process remaining batches
    if (batches.length > 0) {
      await Promise.all(batches);
    }
  };

  try {
    await processBatches();

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    return {
      success: true,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration,
      performance: {
        avgBatchTime: Math.round(duration / batchNumber),
        videosPerSecond: Math.round((totalLoaded / duration) * 1000)
      }
    };
  } catch (error) {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);
    console.error(`❌ Batch processing failed after ${duration}ms:`, error);

    return {
      success: false,
      error: error.message,
      generations: allGenerations, // Return partial data
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  }
};

export const getGeneration = async (id) => {
  return apiCall(`/video/generations/${id}`);
};

export const updateGeneration = async (id, comments, tags, rating, videoIndex, detailedRatings = null) => {
  return apiCall(`/video/generations/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      comments,
      tags,
      rating,
      videoIndex,
      detailedRatings
    })
  });
};

export const deleteGeneration = async (id) => {
  return apiCall(`/video/generations/${id}`, {
    method: 'DELETE'
  });
};

// Download Video
export const downloadVideo = async (videoId) => {
  return apiCall(`/video/generations/${videoId}/download`);
};

// Image Upload
export const uploadImage = async (file) => {
  const formData = new FormData();
  formData.append('image', file);
  const token = localStorage.getItem('token');
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'https://prompt-engine-be-production-0276.up.railway.app/api'}/image/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });


    if (!response.ok) {
      const errorText = await response.text();
      console.error('Upload failed with status:', response.status, 'Error:', errorText);
      throw new Error(`Image upload failed: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error('Upload error:', error);
    throw error;
  }
};

// Generate prompt from image
export const generateImagePrompt = async (imageUrl, enhancedPrompt = '') => {
  try {
    const requestBody = {
      imageUrl
    };

    // Add enhanced prompt if provided
    if (enhancedPrompt) {
      requestBody.enhancedPrompt = enhancedPrompt;
    }

    const response = await apiCall('/video/generate-image-prompt', {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });
    return response;
  } catch (error) {
    console.error('generateImagePrompt API error:', error);
    // Mock data fallback
    let fallbackPrompt = `Create a video based on this image. The image shows a scene that could be animated or expanded into a dynamic video sequence. Consider the visual elements, composition, and potential movement that could bring this image to life.`;

    // If we have an enhanced prompt, use it in the fallback
    if (enhancedPrompt) {
      fallbackPrompt = `Create a dynamic video based on this image. ${enhancedPrompt} Consider the visual elements, composition, and potential movement that could bring this image to life.`;
    }

    return {
      success: true,
      prompt: fallbackPrompt
    };
  }
};

// Enhanced system prompt management functions
export const rateSystemPrompt = async (promptId, rating, comment = null) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment })
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to rate system prompt');
    }

    return response;
  } catch (error) {
    console.error('Error rating system prompt:', error);
    throw error;
  }
};

export const getSystemPromptRatings = async (promptId) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}/ratings`);

    if (!response.success) {
      throw new Error(response.error || 'Failed to get system prompt ratings');
    }

    return response.ratings;
  } catch (error) {
    console.error('Error getting system prompt ratings:', error);
    throw error;
  }
};

export const getSystemPromptUsageStats = async (promptId) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}/usage-stats`);

    if (!response.success) {
      throw new Error(response.error || 'Failed to get system prompt usage stats');
    }

    return response.stats;
  } catch (error) {
    console.error('Error getting system prompt usage stats:', error);
    throw error;
  }
};

export const getVersionHistory = async (promptName) => {
  try {
    const response = await apiCall(`/video/system-prompts/version-history/${encodeURIComponent(promptName)}`);

    if (!response.success) {
      throw new Error(response.error || 'Failed to get version history');
    }

    return response.history;
  } catch (error) {
    console.error('Error getting version history:', error);
    throw error;
  }
};

export const duplicateSystemPrompt = async (promptId, newName = null, author_initials = null) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ newName, author_initials })
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to duplicate system prompt');
    }

    return response.prompt;
  } catch (error) {
    console.error('Error duplicating system prompt:', error);
    throw error;
  }
};

export const createSystemPrompt = async (promptData) => {
  try {
    const response = await apiCall('/video/system-prompts', {
      method: 'POST',
      body: JSON.stringify(promptData)
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to create system prompt');
    }

    return response.prompt;
  } catch (error) {
    console.error('Error creating system prompt:', error);
    throw error;
  }
};

export const updateSystemPrompt = async (promptId, promptData) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}`, {
      method: 'PUT',
      body: JSON.stringify(promptData)
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to update system prompt');
    }

    return response.prompt;
  } catch (error) {
    console.error('Error updating system prompt:', error);
    throw error;
  }
};

export const deleteSystemPrompt = async (promptId) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}`, {
      method: 'DELETE'
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to delete system prompt');
    }

    return response;
  } catch (error) {
    console.error('Error deleting system prompt:', error);
    throw error;
  }
};

// Allow a normal user to delete their own prompt when eligible (owner + zero trials)
export const deleteOwnSystemPrompt = async (promptId) => {
  try {
    const response = await apiCall(`/video/system-prompts/${promptId}/owner-delete`, {
      method: 'DELETE'
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to delete own system prompt');
    }

    return response;
  } catch (error) {
    console.error('Error deleting own system prompt:', error);
    throw error;
  }
};

// Track system prompt usage
export const trackSystemPromptUsage = async (systemPromptId, videoGenerationId) => {
  try {
    const response = await apiCall(`/video/system-prompts/${systemPromptId}/track-usage`, {
      method: 'POST',
      body: JSON.stringify({ videoGenerationId })
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to track system prompt usage');
    }

    return response;
  } catch (error) {
    console.error('Error tracking system prompt usage:', error);
    throw error;
  }
};

// Admin-specific API calls
export const getAllGenerationsBatch = async (options = {}) => {
  const {
    batchSize = 20,
    maxConcurrent = 3,
    delayBetweenBatches = 1000,
    maxRetries = 3,
    onProgress = null,
    onError = null
  } = options;

  const startTime = performance.now();

  let allGenerations = [];
  let offset = 0;
  let hasMore = true;
  let batchNumber = 0;
  let totalLoaded = 0;

  const processBatch = async (currentOffset, retryCount = 0) => {
    try {
      const response = await apiCall(`/admin/generations?limit=${batchSize}&offset=${currentOffset}`);

      if (response.success && response.generations) {
        allGenerations = allGenerations.concat(response.generations);
        totalLoaded += response.generations.length;

        // Check if we have more data
        hasMore = response.generations.length === batchSize;

        // Call progress callback
        if (onProgress) {
          onProgress({
            batchNumber: batchNumber + 1,
            totalLoaded,
            hasMore,
            currentBatch: response.generations
          });
        }

        return response.generations;
      } else {
        hasMore = false;
        return [];
      }
    } catch (error) {
      console.error(`Admin batch ${batchNumber + 1} failed:`, error);

      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches * (retryCount + 1)));
        return processBatch(currentOffset, retryCount + 1);
      } else {
        if (onError) {
          onError({
            batchNumber: batchNumber + 1,
            offset: currentOffset,
            error: error.message
          });
        }
        throw error;
      }
    }
  };

  // Process batches with concurrency control
  const processBatches = async () => {
    const batches = [];

    while (hasMore) {
      const currentOffset = offset;
      const currentBatchNumber = batchNumber;

      batches.push(
        processBatch(currentOffset).then(result => {
          offset += batchSize;
          batchNumber++;
          return result;
        })
      );

      // Control concurrency
      if (batches.length >= maxConcurrent) {
        await Promise.all(batches);
        batches.length = 0; // Clear completed batches

        // Add delay between batch groups
        if (hasMore) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
        }
      }
    }

    // Process remaining batches
    if (batches.length > 0) {
      await Promise.all(batches);
    }
  };

  try {
    await processBatches();

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    return {
      success: true,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration,
      performance: {
        avgBatchTime: Math.round(duration / batchNumber),
        videosPerSecond: Math.round((totalLoaded / duration) * 1000)
      }
    };
  } catch (error) {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);
    console.error(`❌ Admin batch processing failed after ${duration}ms:`, error);

    return {
      success: false,
      error: error.message,
      generations: allGenerations, // Return partial data
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  }
};

export const flagVideo = async (generationId, videoIndex) => {
  try {
    const response = await apiCall(`/admin/generations/${generationId}/flag`, {
      method: 'POST',
      body: JSON.stringify({
        videoIndex: videoIndex
      })
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to flag video');
    }

    return response;
  } catch (error) {
    console.error('Error flagging video:', error);
    throw error;
  }
};

export const getAdminGenerations = async (limit = 50, offset = 0) => {
  return apiCall(`/admin/generations?limit=${limit}&offset=${offset}`);
};

// New improved function for getting video generations with better error handling and pagination
export const getVideoGenerations = async (options = {}) => {
  const {
    limit = 10, // Get first 10 videos immediately
    offset = 0,
    batchSize = 5, // Process in batches of 5
    timeout = 3000, // 3 second timeout
    userId,
    status,
    videoModel
  } = options;

  try {
    const queryParams = new URLSearchParams({
      limit: limit.toString(),
      offset: offset.toString(),
      batchSize: batchSize.toString(),
      timeout: timeout.toString()
    });

    if (userId) queryParams.append('userId', userId);
    if (status) queryParams.append('status', status);
    if (videoModel) queryParams.append('videoModel', videoModel);

    const response = await fetch(`${process.env.REACT_APP_API_URL || 'https://prompt-engine-be-production-0276.up.railway.app/api'}/admin/video-generations?${queryParams}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    return {
      success: true,
      ...data
    };
  } catch (error) {
    console.error('Error fetching video generations:', error);
    return {
      success: false,
      error: error.message,
      generations: [],
      totalCount: 0,
      hasMore: false
    };
  }
};

// New function for streaming additional data
export const streamVideoGenerations = async (options = {}, onData, onProgress, onComplete, onError) => {
  const {
    offset = 0,
    limit = 10,
    userId,
    status,
    videoModel
  } = options;

  try {
    const queryParams = new URLSearchParams({
      offset: offset.toString(),
      limit: limit.toString()
    });

    if (userId) queryParams.append('userId', userId);
    if (status) queryParams.append('status', status);
    if (videoModel) queryParams.append('videoModel', videoModel);

    const response = await fetch(`${process.env.REACT_APP_API_URL || 'https://prompt-engine-be-production-0276.up.railway.app/api'}/admin/stream-video-generations?${queryParams}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'text/plain',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              switch (data.type) {
                case 'info':
                  break;
                case 'data':
                  if (onData) onData(data.data, data.offset, data.count);
                  if (onProgress) onProgress(data.progress);
                  break;
                case 'complete':
                  if (onComplete) onComplete(data.message);
                  return;
                case 'error':
                  if (onError) onError(data.error, data.offset);
                  break;
              }
            } catch (parseError) {
              console.error('Error parsing streaming data:', parseError);
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

  } catch (error) {
    console.error('Error streaming video generations:', error);
    if (onError) onError(error.message);
  }
};

// Get all registered users for filter dropdown
export const getAllUsers = async () => {
  try {
    const response = await fetch(`${process.env.REACT_APP_API_URL || 'https://prompt-engine-be-production-0276.up.railway.app/api'}/admin/all-users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    return {
      success: true,
      users: data.users || [],
      count: data.count || 0
    };
  } catch (error) {
    console.error('Error fetching all users:', error);
    return {
      success: false,
      error: error.message,
      users: [],
      count: 0
    };
  }
};

export const getAdminGeneration = async (id) => {
  return apiCall(`/admin/generations/${id}`);
};

export const updateAdminGeneration = async (id, data) => {
  return apiCall(`/admin/generations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const deleteAdminGeneration = async (id) => {
  return apiCall(`/admin/generations/${id}`, {
    method: 'DELETE'
  });
};

// Admin batch processing for all users' video generations
export const getAdminVideoGenerationsBatch = async (options = {}) => {
  const {
    batchSize = 15,
    maxConcurrent = 2,
    delayBetweenBatches = 800,
    maxRetries = 3,
    onProgress = null,
    onError = null
  } = options;

  const startTime = performance.now();

  let allGenerations = [];
  let offset = 0;
  let hasMore = true;
  let batchNumber = 0;
  let totalLoaded = 0;

  const processBatch = async (currentOffset, retryCount = 0) => {
    try {
      const response = await getVideoGenerations({
        limit: batchSize,
        offset: currentOffset,
        batchSize: batchSize,
        timeout: 5000
      });

      if (response.success && response.generations) {
        allGenerations = allGenerations.concat(response.generations);
        totalLoaded += response.generations.length;

        // Check if we have more data
        hasMore = response.hasMore || response.generations.length === batchSize;

        // Call progress callback
        if (onProgress) {
          onProgress({
            batchNumber: batchNumber + 1,
            totalLoaded,
            hasMore,
            currentBatch: response.generations,
            totalCount: response.totalCount || 0
          });
        }

        return response.generations;
      } else {
        hasMore = false;
        return [];
      }
    } catch (error) {
      console.error(`Admin batch ${batchNumber + 1} failed:`, error);

      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches * (retryCount + 1)));
        return processBatch(currentOffset, retryCount + 1);
      } else {
        if (onError) {
          onError({
            batchNumber: batchNumber + 1,
            offset: currentOffset,
            error: error.message
          });
        }
        throw error;
      }
    }
  };

  // Process batches with concurrency control
  const processBatches = async () => {
    const batches = [];

    while (hasMore) {
      const currentOffset = offset;
      const currentBatchNumber = batchNumber;

      batches.push(
        processBatch(currentOffset).then(result => {
          offset += batchSize;
          batchNumber++;
          return result;
        })
      );

      // Control concurrency
      if (batches.length >= maxConcurrent) {
        await Promise.all(batches);
        batches.length = 0; // Clear completed batches

        // Add delay between batch groups
        if (hasMore) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
        }
      }
    }

    // Process remaining batches
    if (batches.length > 0) {
      await Promise.all(batches);
    }
  };

  try {
    await processBatches();

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    return {
      success: true,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  } catch (error) {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);
    console.error(`❌ Admin batch processing failed after ${duration}ms:`, error);

    return {
      success: false,
      error: error.message,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  }
};

// Sequential admin video generations - ensures only one batch at a time
export const getAdminVideoGenerationsSequential = async (options = {}) => {
  const {
    batchSize = 5,
    delayBetweenBatches = 500,
    maxRetries = 2,
    onProgress = null,
    onError = null,
    // Optional cap for total items to load; if null/undefined, load all available
    maxTotal = null
  } = options;

  const startTime = performance.now();

  let allGenerations = [];
  let offset = 0;
  let hasMore = true;
  let batchNumber = 0;
  let totalLoaded = 0;

  const processBatchSequential = async (currentOffset, retryCount = 0) => {
    try {

      const response = await getVideoGenerations({
        limit: batchSize,
        offset: currentOffset,
        batchSize: batchSize,
        timeout: 15000 // Increased timeout for sequential processing
      });

      if (response.success && response.generations) {
        const batchGenerations = response.generations;
        allGenerations = allGenerations.concat(batchGenerations);
        totalLoaded += batchGenerations.length;

        // Check if we have more data
        hasMore = response.hasMore || batchGenerations.length === batchSize;

        // Call progress callback with current batch data
        if (onProgress) {
          onProgress({
            batchNumber: batchNumber + 1,
            totalLoaded,
            hasMore,
            currentBatch: batchGenerations,
            totalCount: response.totalCount || 0
          });
        }

        // Add delay before next batch to prevent DB overload
        if (hasMore && delayBetweenBatches > 0) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
        }

        return batchGenerations;
      } else {
        hasMore = false;
        return [];
      }
    } catch (error) {
      console.error(`❌ Sequential batch ${batchNumber + 1} failed:`, error);

      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches * (retryCount + 1)));
        return processBatchSequential(currentOffset, retryCount + 1);
      } else {
        if (onError) {
          onError({
            batchNumber: batchNumber + 1,
            offset: currentOffset,
            error: error.message
          });
        }
        throw error;
      }
    }
  };

  // Process batches sequentially (one at a time)
  try {
    while (hasMore) {
      const currentOffset = offset;

      await processBatchSequential(currentOffset);

      offset += batchSize;
      batchNumber++;

      // Stop if no more data, or if caller provided a maxTotal and we've reached it
      if (!hasMore || (typeof maxTotal === 'number' && maxTotal > 0 && totalLoaded >= maxTotal)) {
        break;
      }
    }

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    return {
      success: true,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  } catch (error) {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);
    console.error(`❌ Sequential processing failed after ${duration}ms:`, error);

    return {
      success: false,
      error: error.message,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  }
};

// Optimized parallel user video generations - faster loading with concurrent batches
export const getUserGenerationsOptimized = async (options = {}) => {
  const {
    batchSize = 100,
    maxConcurrentBatches = 3,
    delayBetweenBatches = 50,
    maxRetries = 1,
    onProgress = null,
    onError = null
  } = options;

  const startTime = performance.now();

  let allGenerations = [];
  let offset = 0;
  let hasMore = true;
  let batchNumber = 0;
  let totalLoaded = 0;
  let activeBatches = 0;

  const processBatchParallel = async (currentOffset, retryCount = 0) => {
    try {
      const response = await getUserGenerations({
        limit: batchSize,
        offset: currentOffset,
        batchSize: batchSize,
        timeout: 10000 // Reduced timeout for faster processing
      });

      if (response.success && response.generations) {
        const batchGenerations = response.generations;
        allGenerations = allGenerations.concat(batchGenerations);
        totalLoaded += batchGenerations.length;

        // Check if we have more data
        hasMore = response.hasMore || batchGenerations.length === batchSize;

        // Call progress callback with current batch data
        if (onProgress) {
          onProgress({
            batchNumber: batchNumber + 1,
            totalLoaded,
            hasMore,
            currentBatch: batchGenerations,
            totalCount: response.totalCount || 0
          });
        }

        return batchGenerations;
      } else {
        hasMore = false;
        return [];
      }
    } catch (error) {
      console.error(`❌ Parallel batch ${batchNumber + 1} failed:`, error);

      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches * (retryCount + 1)));
        return processBatchParallel(currentOffset, retryCount + 1);
      } else {
        if (onError) {
          onError({
            batchNumber: batchNumber + 1,
            offset: currentOffset,
            error: error.message
          });
        }
        throw error;
      }
    }
  };

  // Process batches in parallel with controlled concurrency
  try {
    const batchPromises = [];

    while (hasMore && activeBatches < maxConcurrentBatches) {
      const currentOffset = offset;
      const batchPromise = processBatchParallel(currentOffset)
        .then((result) => {
          activeBatches--;
          return result;
        })
        .catch((error) => {
          activeBatches--;
          throw error;
        });

      batchPromises.push(batchPromise);
      activeBatches++;
      offset += batchSize;
      batchNumber++;

      // Small delay between starting batches to prevent overwhelming the server
      if (delayBetweenBatches > 0) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
      }

      // Stop if we've loaded enough
      if (totalLoaded >= 200) { // Increased limit for faster loading
        break;
      }
    }

    // Wait for all active batches to complete
    await Promise.allSettled(batchPromises);

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    return {
      success: true,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      hasMore,
      duration: `${duration}ms`,
      optimized: true
    };
  } catch (error) {
    console.error('❌ Optimized parallel loading failed:', error);
    return {
      success: false,
      error: error.message,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      hasMore: false
    };
  }
};

// Sequential user video generations - ensures only one batch at a time
export const getUserGenerationsSequential = async (options = {}) => {
  const {
    batchSize = 5,
    delayBetweenBatches = 300,
    maxRetries = 2,
    onProgress = null,
    onError = null
  } = options;

  const startTime = performance.now();

  let allGenerations = [];
  let offset = 0;
  let hasMore = true;
  let batchNumber = 0;
  let totalLoaded = 0;

  const processBatchSequential = async (currentOffset, retryCount = 0) => {
    try {

      const response = await getUserGenerations({
        limit: batchSize,
        offset: currentOffset,
        batchSize: batchSize,
        timeout: 15000 // Increased timeout for sequential processing
      });

      if (response.success && response.generations) {
        const batchGenerations = response.generations;
        allGenerations = allGenerations.concat(batchGenerations);
        totalLoaded += batchGenerations.length;

        // Check if we have more data
        hasMore = response.hasMore || batchGenerations.length === batchSize;


        // Call progress callback with current batch data
        if (onProgress) {
          onProgress({
            batchNumber: batchNumber + 1,
            totalLoaded,
            hasMore,
            currentBatch: batchGenerations,
            totalCount: response.totalCount || 0
          });
        }

        // Add delay before next batch to prevent DB overload
        if (hasMore && delayBetweenBatches > 0) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
        }

        return batchGenerations;
      } else {
        hasMore = false;
        return [];
      }
    } catch (error) {
      console.error(`❌ Sequential user batch ${batchNumber + 1} failed:`, error);

      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches * (retryCount + 1)));
        return processBatchSequential(currentOffset, retryCount + 1);
      } else {
        if (onError) {
          onError({
            batchNumber: batchNumber + 1,
            offset: currentOffset,
            error: error.message
          });
        }
        throw error;
      }
    }
  };

  // Process batches sequentially (one at a time)
  try {
    while (hasMore) {
      const currentOffset = offset;

      await processBatchSequential(currentOffset);

      offset += batchSize;
      batchNumber++;

      // Stop if we've loaded enough or no more data
      if (!hasMore || totalLoaded >= 30) { // Limit to 30 videos max for performance
        break;
      }
    }

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    return {
      success: true,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  } catch (error) {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);
    console.error(`❌ Sequential user processing failed after ${duration}ms:`, error);

    return {
      success: false,
      error: error.message,
      generations: allGenerations,
      totalLoaded,
      totalBatches: batchNumber,
      duration
    };
  }
};
