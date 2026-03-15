// const axios = require('axios');
// const falAI = require('@fal-ai/serverless-client');
// const spacesService = require('./spacesService');

// class VideoService {
//   constructor() {
//     this.waveSpeedApiKey = process.env.WAVESPEED_API_KEY;
//     this.falApiKey = process.env.FAL_API_KEY || process.env.FAL_AI_KEY;
//     this.maxRetries = 1;
//     this.retryDelay = 2000;
    
//     this.creditStatus = {
//       lastChecked: null,
//       hasCredits: true,
//       errorMessage: null
//     };
    
//     if (this.falApiKey) {
//       falAI.config({
//         credentials: this.falApiKey
//       });
//       this.fal = falAI;
//     }
//   }

//   async checkWaveSpeedCredits() {
//     try {
//       const now = Date.now();
//       if (this.creditStatus.lastChecked && (now - this.creditStatus.lastChecked) < 300000) {
//         return this.creditStatus;
//       }

//       if (!this.waveSpeedApiKey) {
//         this.creditStatus = {
//           lastChecked: now,
//           hasCredits: false,
//           errorMessage: 'WaveSpeed API key not configured'
//         };
//         return this.creditStatus;
//       }

//       const testPayload = {
//         prompt: 'test',
//         aspect_ratio: '16:9',
//         duration: 1,
//         resolution: '480p'
//       };

//       const response = await axios.post('https://api.wavespeed.ai/api/v3/google/veo3-fast', testPayload, {
//         headers: {
//           'Authorization': `Bearer ${this.waveSpeedApiKey}`,
//           'Content-Type': 'application/json'
//         },
//         timeout: 10000
//       });

//       this.creditStatus = {
//         lastChecked: now,
//         hasCredits: true,
//         errorMessage: null
//       };
//       return this.creditStatus;

//     } catch (error) {
//       let errorMessage = 'Unknown error';
//       let hasCredits = false;

//       if (error.response) {
//         if (error.response.status === 400 && error.response.data?.message?.includes('Insufficient credits')) {
//           errorMessage = 'Insufficient credits';
//           hasCredits = false;
//         } else if (error.response.status === 401) {
//           errorMessage = 'Invalid API key';
//           hasCredits = false;
//         } else if (error.response.status === 429) {
//           errorMessage = 'Rate limit exceeded';
//           hasCredits = false;
//         } else {
//           errorMessage = `API Error: ${error.response.status}`;
//           hasCredits = true;
//         }
//       } else if (error.request) {
//         errorMessage = 'No response received';
//         hasCredits = false;
//       } else {
//         errorMessage = error.message;
//         hasCredits = false;
//       }

//       this.creditStatus = {
//         lastChecked: Date.now(),
//         hasCredits,
//         errorMessage
//       };
//       return this.creditStatus;
//     }
//   }

//   static getAvailableModels() {
//     return {
//       // FAL.AI MODELS (Image-to-Video)
//       'fal-veo-3.1-i2v': {
//         id: 'veo3.1/image-to-video',
//         name: 'Veo 3.1 Image-to-Video',
//         provider: 'Google',
//         description: 'Generate videos from images using Google\'s Veo 3.1',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/veo3.1/image-to-video',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-veo-3.1-fast-i2v': {
//         id: 'veo3.1/fast/image-to-video',
//         name: 'Veo 3.1 Fast Image-to-Video',
//         provider: 'Google',
//         description: 'Fast version of Veo 3.1 for image-to-video',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/veo3.1/fast/image-to-video',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-kling-2.5-turbo-i2v': {
//         id: 'kling-video/v2.5-turbo/pro/image-to-video',
//         name: 'Kling 2.5 Turbo Pro Image-to-Video',
//         provider: 'Kuaishou',
//         description: 'Top-tier image-to-video generation with unparalleled motion fluidity',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/kling-video/v2.5-turbo/pro/image-to-video',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-kling-2.5-turbo-t2v': {
//         id: 'kling-video/v2.5-turbo/pro/text-to-video',
//         name: 'Kling 2.5 Turbo Pro Text-to-Video',
//         provider: 'Kuaishou',
//         description: 'Top-tier text-to-video generation with unparalleled motion fluidity',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'fal',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://fal.ai/models/kling-video/v2.5-turbo/pro/text-to-video',
//         defaultParams: {
//           prompt: ''
//         }
//       },
//       'fal-wan-2.5-i2v': {
//         id: 'wan/v2.5/image-to-video',
//         name: 'Wan 2.5 Image to Video',
//         provider: 'Wan',
//         description: 'The best open source video model, with sound on',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/wan/v2.5/image-to-video',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-seedance-pro-i2v': {
//         id: 'bytedance/seedance/v1/pro/fast/image-to-video',
//         name: 'Seedance 1.0 Pro Fast Image-to-Video',
//         provider: 'ByteDance',
//         description: 'Image to Video endpoint for Seedance 1.0 Pro Fast, next-generation video model',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/bytedance/seedance/v1/pro/fast/image-to-video',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-seedance-pro-t2v': {
//         id: 'bytedance/seedance/v1/pro/fast/text-to-video',
//         name: 'Seedance 1.0 Pro Fast Text-to-Video',
//         provider: 'ByteDance',
//         description: 'Text to Video endpoint for Seedance 1.0 Pro Fast, next-generation video model',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'fal',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://fal.ai/models/bytedance/seedance/v1/pro/fast/text-to-video',
//         defaultParams: {
//           prompt: ''
//         }
//       },
//       'fal-vidu-q2-i2v': {
//         id: 'vidu/q2/image-to-video/pro',
//         name: 'Vidu Q2 Image-to-Video Pro',
//         provider: 'Vidu',
//         description: 'Latest Vidu Q2 models with much better quality and control',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/vidu/q2/image-to-video/pro',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-vidu-q2-t2v': {
//         id: 'vidu/q2/text-to-video',
//         name: 'Vidu Q2 Text-to-Video',
//         provider: 'Vidu',
//         description: 'Latest Vidu Q2 models with much better quality and control',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'fal',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://fal.ai/models/vidu/q2/text-to-video',
//         defaultParams: {
//           prompt: ''
//         }
//       },
//       'fal-pixverse-v5-i2v': {
//         id: 'pixverse/v5/image-to-video',
//         name: 'PixVerse V5 Image-to-Video',
//         provider: 'PixVerse',
//         description: 'Generate high quality video clips from text and image prompts',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'fal',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://fal.ai/models/pixverse/v5/image-to-video',
//         defaultParams: {
//           prompt: '',
//           image_url: ''
//         }
//       },
//       'fal-veo-3.1-t2v': {
//         id: 'veo3.1',
//         name: 'Veo 3.1 Text-to-Video',
//         provider: 'Google',
//         description: 'Veo 3.1 by Google, the most advanced AI video generation model with sound',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'fal',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://fal.ai/models/veo3.1',
//         defaultParams: {
//           prompt: ''
//         }
//       },
//       'fal-veo-3.1-fast-t2v': {
//         id: 'veo3.1/fast',
//         name: 'Veo 3.1 Fast Text-to-Video',
//         provider: 'Google',
//         description: 'Faster and more cost effective version of Google\'s Veo 3.1',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'fal',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://fal.ai/models/veo3.1/fast',
//         defaultParams: {
//           prompt: ''
//         }
//       },
//       'fal-flux-1': {
//         id: 'fal-ai/flux-1',
//         name: 'Fal.ai Flux 1',
//         provider: 'Fal.ai',
//         description: 'High-quality image generation model',
//         supportsImages: true,
//         maxImages: 1,
//         service: 'fal',
//         available: true,
//         isImageFallback: true,
//         category: 'text-to-image'
//       },
//       // WAVESPEED MODELS
//       'wavespeed-wan-2.2-t2v-480p': {
//         id: 'wan-2.2/t2v-480p',
//         name: 'Wan 2.2 Text-to-Video (480p)',
//         provider: 'WaveSpeed.ai',
//         description: 'Generate unlimited AI videos with Wan 2.2 text to video model',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/t2v-480p',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-wan-2.2-t2v-720p': {
//         id: 'wan-2.2/t2v-720p',
//         name: 'Wan 2.2 Text-to-Video (720p)',
//         provider: 'WaveSpeed.ai',
//         description: 'High-resolution text to video generation',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/t2v-720p',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-wan-2.2-i2v-720p': {
//         id: 'wan-2.2/i2v-720p',
//         name: 'Wan 2.2 Image-to-Video (720p)',
//         provider: 'WaveSpeed.ai',
//         description: 'Generate unlimited AI videos with Wan 2.2 image to video model',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-720p',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-wan-2.2-i2v-5b-720p': {
//         id: 'wan-2.2/i2v-5b-720p',
//         name: 'Wan 2.2 I2V 5B 720p',
//         provider: 'WaveSpeed.ai',
//         description: 'Wan 2.2 image-to-video model with 5B parameters',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-5b-720p',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-seedance-pro-i2v': {
//         id: 'bytedance/seedance-v1-lite-i2v-1080p',
//         name: 'Seedance V1 Pro Image-to-Video (1080p)',
//         provider: 'ByteDance',
//         description: 'ByteDance Seedance Lite for coherent multi-shot video generation',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-lite-i2v-1080p',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-seedance-pro-t2v': {
//         id: 'bytedance/seedance-v1-lite-t2v-720p',
//         name: 'Seedance V1 Lite Text-to-Video (720p)',
//         provider: 'ByteDance',
//         description: 'ByteDance Seedance Lite for coherent multi-shot video generation',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-lite-t2v-720p',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-veo3-fast-t2v': {
//         id: 'google/veo3-fast',
//         name: 'Google Veo 3 Fast Text-to-Video',
//         provider: 'Google',
//         description: 'Faster and more cost-effective than standard Veo 3',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
//         defaultParams: {
//           prompt: '',
//           aspect_ratio: '16:9',
//           duration: 8,
//           generate_audio: true,
//           resolution: '720p'
//         }
//       },
//       'wavespeed-veo3-fast-i2v': {
//         id: 'google/veo3-fast',
//         name: 'Google Veo 3 Fast Image-to-Video',
//         provider: 'Google',
//         description: 'Faster and more cost-effective image-to-video',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast',
//         defaultParams: {
//           prompt: '',
//           aspect_ratio: '16:9',
//           duration: 8,
//           generate_audio: true,
//           resolution: '720p'
//         }
//       },
//       'wavespeed-kling-v2.1-master-t2v': {
//         id: 'kwaivgi/kling-v2.1-t2v-master',
//         name: 'Kling V2.1 Master Text-to-Video',
//         provider: 'Kuaishou',
//         description: 'Latest evolution of Kuaishou\'s AI-powered video generation',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v2.1-t2v-master',
//         defaultParams: {
//           prompt: '',
//           aspect_ratio: '16:9',
//           duration: 5,
//           guidance_scale: 0.5
//         }
//       },
//       'wavespeed-kling-v2.1-i2v': {
//         id: 'kling-v2.1-i2v-standard',
//         name: 'Kling V2.1 Image-to-Video Standard',
//         provider: 'Kuaishou',
//         description: 'Latest evolution of Kuaishou\'s AI-powered video generation',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v2.1-i2v-standard',
//         defaultParams: {
//           duration: 5,
//           guidance_scale: 0.5,
//           negative_prompt: 'blur, distort, and low quality',
//           prompt: ''
//         }
//       },
//       'wavespeed-hailuo-pro-t2v': {
//         id: 'minimax/hailuo-02/t2v-standard',
//         name: 'Hailuo 02 Pro Text-to-Video',
//         provider: 'MiniMax',
//         description: 'Hailuo 02 is a new AI video generation model from Hailuo AI',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/minimax/hailuo-02/t2v-standard',
//         defaultParams: {
//           prompt: '',
//           duration: 6,
//           enable_prompt_expansion: true
//         }
//       },
//       'wavespeed-hailuo-i2v': {
//         id: 'hailuo-02/i2v-standard',
//         name: 'Hailuo 02 Image-to-Video Standard',
//         provider: 'MiniMax',
//         description: 'Ultra-clear 1080P resolution with unprecedented responsiveness',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/minimax/hailuo-02/i2v-standard',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-pixverse-i2v': {
//         id: 'pixverse-v4.5-i2v',
//         name: 'PixVerse V4.5 Image-to-Video',
//         provider: 'PixVerse',
//         description: 'High-quality videos from text descriptions with multiple resolutions',
//         supportsImages: true,
//         maxImages: 3,
//         service: 'wavespeed',
//         available: true,
//         category: 'image-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/pixverse/pixverse-v4.5-i2v',
//         defaultParams: {
//           prompt: '',
//           duration: 5,
//           guidance_scale: 7.5
//         }
//       },
//       'wavespeed-veo2-t2v': {
//         id: 'google/veo2',
//         name: 'Google Veo 2 Text-to-Video',
//         provider: 'Google',
//         description: 'Previous generation high-quality video generation model',
//         supportsImages: false,
//         maxImages: 0,
//         service: 'wavespeed',
//         available: true,
//         category: 'text-to-video',
//         apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo2',
//         defaultParams: {
//           prompt: '',
//           aspect_ratio: '16:9',
//           duration: 5,
//           enable_prompt_expansion: true,
//           resolution: '720p'
//         }
//       }
//     };
//   }

//   async generateVideo(videoModel, prompt, referenceImages = [], options = {}) {
//     console.log('=== Video Generation Debug ===');
//     console.log('Video model:', videoModel);
//     console.log('Prompt:', prompt);
//     console.log('Reference images:', referenceImages);
//     console.log('Options:', options);
    
//     const model = VideoService.getAvailableModels()[videoModel];
//     if (!model) {
//       throw new Error(`Video model ${videoModel} not found`);
//     }

//     console.log('Model found:', model.name);
//     console.log('Model service:', model.service);
//     console.log('Model supports images:', model.supportsImages);
//     console.log('Model max images:', model.maxImages);

//     if (model.available === false) {
//       console.warn(`Model ${model.name} is not available, using fallback`);
      
//       const availableModels = VideoService.getAvailableModels();
//       const fallbackModel = Object.values(availableModels).find(m => m.available === true && m.service === 'fal');
      
//       if (fallbackModel) {
//         console.log(`Using fallback model: ${fallbackModel.name}`);
//         return this.generateWithFal(fallbackModel, prompt, referenceImages, options);
//       } else {
//         throw new Error(`Model ${model.name} is not available and no fallback found`);
//       }
//     }

//     const validReferenceImages = (referenceImages || []).filter(img => {
//       if (!img) return false;
//       if (typeof img !== 'string') return false;
//       const trimmed = img.trim();
//       if (trimmed === '') return false;
//       if (trimmed === 'null') return false;
//       try {
//         new URL(trimmed);
//         return true;
//       } catch {
//         return false;
//       }
//     });
//     console.log('Valid reference images:', validReferenceImages);

//     if (validReferenceImages.length > 0 && !model.supportsImages) {
//       throw new Error(`Model ${model.name} does not support reference images`);
//     }

//     if (validReferenceImages.length > model.maxImages) {
//       throw new Error(`Model ${model.name} supports maximum ${model.maxImages} images`);
//     }

//     if (model.service === 'wavespeed') {
//       console.log('Routing to WaveSpeed service');
//       return this.generateWithWaveSpeed(model, prompt, validReferenceImages, options);
//     } else if (model.service === 'fal') {
//       console.log('Routing to Fal.ai service');
//       return this.generateWithFal(model, prompt, validReferenceImages, options);
//     } else {
//       throw new Error(`Unknown service: ${model.service}`);
//     }
//   }

//   async generateWithWaveSpeed(model, prompt, referenceImages, options = {}) {
//     console.log(`Generating video with WaveSpeed model: ${model.name}`);
//     console.log('Reference images received:', referenceImages);
//     console.log('Model supports images:', model.supportsImages);
    
//     const validReferenceImages = (referenceImages || []).filter(img => {
//       if (!img) return false;
//       if (typeof img !== 'string') return false;
//       const trimmed = img.trim();
//       if (trimmed === '') return false;
//       if (trimmed === 'null') return false;
//       try {
//         new URL(trimmed);
//         return true;
//       } catch {
//         return false;
//       }
//     });
    
//     console.log('Valid reference images:', validReferenceImages);
    
//     const isImageToVideo = validReferenceImages && validReferenceImages.length > 0 && model.supportsImages;
//     console.log('Is image-to-video:', isImageToVideo);
    
//     try {
//       let payload;
      
//       if (model.id === 'wavespeed-ai/flux-dev-lora') {
//         payload = {
//           prompt: prompt,
//           image: validReferenceImages[0] || "",
//           guidance_scale: options.guidance_scale || 3.5,
//           loras: options.loras || [
//             {
//               path: "strangerzonehf/Flux-Super-Realism-LoRA",
//               scale: 1
//             }
//           ],
//           num_images: options.num_images || 1,
//           num_inference_steps: options.num_inference_steps || 28,
//           output_format: options.output_format || "jpeg",
//           seed: options.seed || -1,
//           size: options.size || "1024*1024",
//           strength: options.strength || 0.8
//         };
//         console.log('Using flux-dev-lora specific payload format');
//       } else if (model.id === 'google/veo3-fast') {
//         payload = {
//           prompt: prompt,
//           aspect_ratio: options.aspect_ratio || "16:9",
//           duration: options.duration || 8,
//           generate_audio: options.generate_audio || true,
//           resolution: options.resolution || "720p"
//         };
//         console.log('Using veo3-fast specific payload format');
//       } else if (isImageToVideo) {
//         payload = {
//           duration: options.duration || "5",
//           guidance_scale: options.guidance_scale || 0.5,
//           image: validReferenceImages[0],
//           negative_prompt: options.negative_prompt || "blur, distort, and low quality",
//           prompt: prompt
//         };
//       } else {
//         payload = {
//           provider: model.provider,
//           model: model.id,
//           prompt: prompt,
//           camera_fixed: options.camera_fixed || false,
//           duration: options.duration || 5,
//           seed: options.seed || -1
//         };
//         console.log('Using text-to-video payload format');
//       }

//       console.log('WaveSpeed payload:', JSON.stringify(payload, null, 2));
      
//       const creditStatus = await this.checkWaveSpeedCredits();
//       if (!creditStatus.hasCredits) {
//         throw new Error(`WaveSpeed API Error: ${creditStatus.errorMessage}. Please check your account status at https://wavespeed.ai`);
//       }
      
//       const result = await this.callWaveSpeedWithProgressTracking(payload, model, isImageToVideo, generationId, VideoGenerationModel, videoIndex, totalVideos);

//       let finalUrl = result.videoUrl;
//       try {
//         console.log('[Spaces] Attempting upload for progress-tracked video:', result.videoUrl);
//         const uploadRes = await spacesService.uploadFromUrlToSpaces(
//           result.videoUrl,
//           `videos/${new Date().toISOString().slice(0,10)}/${model.name.replace(/\s+/g,'-').toLowerCase()}-${Date.now()}.mp4`
//         );
//         if (uploadRes && uploadRes.url) {
//           console.log('[Spaces] Replacing progress-tracked URL with Spaces URL:', uploadRes.url);
//           finalUrl = uploadRes.url;
//         }
//       } catch (_) {}

//       return {
//         videoUrl: finalUrl,
//         videoId: result.videoId,
//         status: result.status,
//         metadata: {
//           ...result.metadata,
//           model: model.name,
//           provider: model.provider,
//           service: 'wavespeed',
//           prompt: prompt,
//           referenceImages: referenceImages || [],
//           isImageToVideo: isImageToVideo
//         }
//       };
//     } catch (error) {
//       console.error('WaveSpeed generation with progress tracking failed:', error.message);
//       throw error;
//     }
//   }

//   async callWaveSpeedWithProgressTracking(payload, model, isImageToVideo, generationId, VideoGenerationModel, videoIndex, totalVideos) {
//     try {
//       console.log('Calling WaveSpeed API with progress tracking...');
//       console.log('Is image-to-video:', isImageToVideo);
//       console.log('Model ID:', model.id);
      
//       let endpoint;
//       let requestPayload;
      
//       if (model.id === 'wavespeed-ai/flux-dev-lora') {
//         endpoint = `https://api.wavespeed.ai/api/v3/wavespeed-ai/flux-dev-lora`;
//         requestPayload = {
//           enable_base64_output: false,
//           enable_safety_checker: true,
//           enable_sync_mode: false,
//           guidance_scale: payload.guidance_scale || 3.5,
//           image: payload.image || "",
//           loras: payload.loras || [
//             {
//               path: "strangerzonehf/Flux-Super-Realism-LoRA",
//               scale: 1
//             }
//           ],
//           num_images: payload.num_images || 1,
//           num_inference_steps: payload.num_inference_steps || 28,
//           output_format: payload.output_format || "jpeg",
//           prompt: payload.prompt,
//           seed: payload.seed || -1,
//           size: payload.size || "1024*1024",
//           strength: payload.strength || 0.8
//         };
//       } else if (model.id === 'google/veo3-fast') {
//         endpoint = `https://api.wavespeed.ai/api/v3/google/veo3-fast`;
//         requestPayload = {
//           aspect_ratio: payload.aspect_ratio || "16:9",
//           duration: payload.duration || 8,
//           generate_audio: payload.generate_audio || true,
//           prompt: payload.prompt,
//           resolution: payload.resolution || "720p"
//         };
//       } else if (isImageToVideo) {
//         let modelEndpointId = model.id;
//         const modelEndpointMapping = {
//           'seedance-v1-lite-i2v-720p': 'kling-v2.1-i2v-standard',
//           'seedance-v1-pro-i2v-480p': 'kling-v2.1-i2v-standard',
//           'seedance-v1-pro-i2v-720p': 'kling-v2.1-i2v-standard',
//         };
        
//         if (modelEndpointMapping[model.id]) {
//           modelEndpointId = modelEndpointMapping[model.id];
//         }
        
//         endpoint = `https://api.wavespeed.ai/api/v3/kwaivgi/${modelEndpointId}`;
//         requestPayload = payload;
//       } else {
//         endpoint = model.apiEndpoint;
//         console.log('DEBUG: Setting endpoint from model.apiEndpoint');
//         console.log('DEBUG: model.apiEndpoint =', model.apiEndpoint);
//         console.log('DEBUG: model.provider =', model.provider);
//         console.log('DEBUG: model.id =', model.id);
//         console.log('DEBUG: endpoint after setting =', endpoint);
        
//         requestPayload = {
//           camera_fixed: payload.camera_fixed || false,
//           duration: payload.duration || 5,
//           image: payload.image || null,
//           prompt: payload.prompt,
//           seed: payload.seed || -1
//         };

//         Object.keys(requestPayload).forEach(key => {
//           if (requestPayload[key] === null) {
//             delete requestPayload[key];
//           }
//         });
//       }

//       console.log(`WaveSpeed endpoint: ${endpoint}`);
//       console.log('Request payload:', JSON.stringify(requestPayload, null, 2));
      
//       if (!this.waveSpeedApiKey) {
//         throw new Error('WaveSpeed API key not configured. Please set WAVESPEED_API_KEY environment variable.');
//       }
      
//       const response = await axios.post(endpoint, requestPayload, {
//         headers: {
//           'Authorization': `Bearer ${this.waveSpeedApiKey}`,
//           'Content-Type': 'application/json'
//         },
//         timeout: 120000
//       });

//       console.log('WaveSpeed API response status:', response.status);
//       console.log('WaveSpeed API response:', JSON.stringify(response.data, null, 2));

//       if (response.data && response.data.data && response.data.data.id) {
//         const predictionId = response.data.data.id;
//         const getUrl = response.data.data.urls?.get;
        
//         console.log('Prediction ID:', predictionId);
//         console.log('Polling URL:', getUrl);
        
//         if (getUrl) {
//           const result = await this.pollWaveSpeedResult(getUrl, predictionId, 120, async (progress, status) => {
//             if (VideoGenerationModel && generationId) {
//               const finalProgress = Math.round(10 + (videoIndex / totalVideos) * 70 + (progress * 0.2));
//               await VideoGenerationModel.updateGeneration(generationId, {
//                 progress: finalProgress,
//                 status: status === 'completed' ? 'completed' : 'generating'
//               });
//               console.log(`Updated progress for generation ${generationId}: ${finalProgress}% (${status})`);
//             }
//           });
//           return result;
//         } else {
//           throw new Error('No polling URL provided in WaveSpeed response');
//         }
//       } else {
//         throw new Error('Invalid response from WaveSpeed API - no prediction ID');
//       }
//     } catch (error) {
//       console.error('WaveSpeed API error with progress tracking:', error.message);
//       throw error;
//     }
//   }

//   async generateWithFalWithProgress(model, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos) {
//     return this.generateWithFal(model, prompt, referenceImages, options);
//   }

//   async getServiceStatus() {
//     const waveSpeedStatus = await this.checkWaveSpeedCredits();
    
//     return {
//       wavespeed: {
//         available: !!this.waveSpeedApiKey,
//         hasCredits: waveSpeedStatus.hasCredits,
//         errorMessage: waveSpeedStatus.errorMessage,
//         lastChecked: waveSpeedStatus.lastChecked
//       },
//       fal: {
//         available: !!this.falApiKey
//       }
//     };
//   }

//   // Get only available models
//   getAvailableModelsOnly() {
//     const allModels = VideoService.getAvailableModels();
    
//     // Ensure all models have required fields
//     return Object.entries(allModels)
//       .filter(([_, model]) => model.available !== false)
//       .reduce((acc, [key, model]) => {
//         // Add default category if missing
//         if (!model.category) {
//           model.category = model.supportsImages ? 'image-to-video' : 'text-to-video';
//         }
        
//         acc[key] = model;
//         return acc;
//       }, {});
//   }

//   async pollWaveSpeedResult(getUrl, predictionId, maxAttempts = 120, progressCallback = null) {
//     console.log(`Polling WaveSpeed result for prediction ${predictionId}...`);
    
//     for (let attempt = 1; attempt <= maxAttempts; attempt++) {
//       try {
//         console.log(`Polling attempt ${attempt}/${maxAttempts}...`);
        
//         const response = await axios.get(getUrl, {
//           headers: {
//             'Authorization': `Bearer ${this.waveSpeedApiKey}`,
//             'Content-Type': 'application/json'
//           },
//           timeout: 30000
//         });

//         console.log('Polling response:', JSON.stringify(response.data, null, 2));

//         if (response.data && response.data.data) {
//           const data = response.data.data;
          
//           const baseProgress = 20;
//           const progressIncrement = 60 / maxAttempts;
//           const currentProgress = Math.min(baseProgress + (attempt * progressIncrement), 80);
          
//           if (progressCallback) {
//             await progressCallback(currentProgress, data.status);
//           }
          
//           if (data.status === 'completed' && data.outputs && data.outputs.length > 0) {
//             const videoUrl = data.outputs[0];
//             console.log('🎉 Video generation completed! URL:', videoUrl);
            
//             if (progressCallback) {
//               await progressCallback(100, 'completed');
//             }
            
//             return {
//               videoUrl: videoUrl,
//               videoId: predictionId,
//               status: 'completed',
//               metadata: data
//             };
//           } else if (data.status === 'failed') {
//             console.log('❌ Generation failed:', data.error);
            
//             if (progressCallback) {
//               await progressCallback(0, 'failed');
//             }
            
//             throw new Error(`WaveSpeed generation failed: ${data.error || 'Unknown error'}`);
//           } else if (data.status === 'processing' || data.status === 'created') {
//             if (attempt < maxAttempts) {
//               const waitTime = Math.min(5000 + (attempt * 1000), 15000);
//               console.log(`Waiting ${waitTime}ms before next poll... (Progress: ${currentProgress.toFixed(1)}%)`);
//               await this.sleep(waitTime);
//               continue;
//             } else {
//               if (progressCallback) {
//                 await progressCallback(0, 'failed');
//               }
//               throw new Error('WaveSpeed generation timed out after 10 minutes');
//             }
//           }
//         }
//       } catch (error) {
//         console.error(`Polling attempt ${attempt} failed:`, error.message);
//         if (attempt === maxAttempts) {
//           if (progressCallback) {
//             await progressCallback(0, 'failed');
//           }
//           throw error;
//         }
//         const waitTime = Math.min(5000 + (attempt * 1000), 15000);
//         await this.sleep(waitTime);
//       }
//     }
    
//     if (progressCallback) {
//       await progressCallback(0, 'failed');
//     }
//     throw new Error('WaveSpeed polling timed out after 10 minutes');
//   }

//   async callWaveSpeed(payload, model, isImageToVideo) {
//     try {
//       console.log('Calling WaveSpeed API with correct endpoint format...');
//       console.log('Is image-to-video:', isImageToVideo);
//       console.log('Model ID:', model.id);
      
//       let endpoint;
//       let requestPayload;
      
//       if (model.id === 'wavespeed-ai/flux-dev-lora') {
//         endpoint = `https://api.wavespeed.ai/api/v3/wavespeed-ai/flux-dev-lora`;
//         requestPayload = {
//           enable_base64_output: false,
//           enable_safety_checker: true,
//           enable_sync_mode: false,
//           guidance_scale: payload.guidance_scale || 3.5,
//           image: payload.image || "",
//           loras: payload.loras || [
//             { path: "strangerzonehf/Flux-Super-Realism-LoRA", scale: 1 }
//           ],
//           num_images: payload.num_images || 1,
//           num_inference_steps: payload.num_inference_steps || 28,
//           output_format: payload.output_format || "jpeg",
//           prompt: payload.prompt,
//           seed: payload.seed || -1,
//           size: payload.size || "1024*1024",
//           strength: payload.strength || 0.8
//         };
//       } else if (model.id === 'google/veo3-fast') {
//         endpoint = `https://api.wavespeed.ai/api/v3/google/veo3-fast`;
//         requestPayload = {
//           aspect_ratio: payload.aspect_ratio || "16:9",
//           duration: payload.duration || 8,
//           generate_audio: payload.generate_audio || true,
//           prompt: payload.prompt,
//           resolution: payload.resolution || "720p"
//         };
//       } else {
//         endpoint = model.apiEndpoint;
//         requestPayload = payload;
//       }

//       console.log(`WaveSpeed endpoint: ${endpoint}`);
//       console.log('Request payload:', JSON.stringify(requestPayload, null, 2));
      
//       if (!this.waveSpeedApiKey) {
//         throw new Error('WaveSpeed API key not configured.');
//       }
      
//       const response = await axios.post(endpoint, requestPayload, {
//         headers: {
//           'Authorization': `Bearer ${this.waveSpeedApiKey}`,
//           'Content-Type': 'application/json'
//         },
//         timeout: 120000
//       });

//       console.log('WaveSpeed API response status:', response.status);

//       if (response.data && response.data.data && response.data.data.id) {
//         const predictionId = response.data.data.id;
//         const getUrl = response.data.data.urls?.get;
        
//         console.log('Prediction ID:', predictionId);
//         console.log('Polling URL:', getUrl);
        
//         if (getUrl) {
//           const result = await this.pollWaveSpeedResult(getUrl, predictionId, 120);
//           return result;
//         } else {
//           throw new Error('No polling URL provided in WaveSpeed response');
//         }
//       } else {
//         throw new Error('Invalid response from WaveSpeed API');
//       }
//     } catch (error) {
//       console.error('WaveSpeed API error:', error.message);
//       throw error;
//     }
//   }

//   async callWaveSpeedWithRetry(payload, model, isImageToVideo) {
//     let lastError;

//     for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
//       try {
//         return await this.callWaveSpeed(payload, model, isImageToVideo);
//       } catch (error) {
//         lastError = error;
        
//         if (this.isRetryableError(error) && attempt < this.maxRetries) {
//           const delay = this.retryDelay * Math.pow(2, attempt - 1);
//           await this.sleep(delay);
//           continue;
//         }
        
//         throw error;
//       }
//     }

//     throw lastError;
//   }

//   async callFal(payload) {
//     console.log('Calling fal.ai with payload:', JSON.stringify(payload, null, 2));
    
//     if (!this.falApiKey) {
//       console.error('Fal.ai API key not configured');
//       throw new Error('Fal.ai API key not configured. Please check your FAL_API_KEY.');
//     }
    
//     try {
//       const result = await falAI.run(payload.model, {
//         input: {
//           prompt: payload.prompt,
//           image_url: payload.image_urls?.[0] || null,
//           width: payload.width || 1920,
//           height: payload.height || 1080,
//           duration: payload.duration || 4,
//           fps: payload.fps || 24
//         }
//       });

//       console.log('Fal.ai response:', JSON.stringify(result, null, 2));

//       if (result && result.video) {
//         let finalUrl = result.video;
//         try {
//           const uploadRes = await spacesService.uploadFromUrlToSpaces(
//             result.video,
//             `videos/${new Date().toISOString().slice(0,10)}/${payload.model}-${Date.now()}.mp4`
//           );
//           if (uploadRes && uploadRes.url) finalUrl = uploadRes.url;
//         } catch (_) {}
//         return {
//           videoUrl: finalUrl,
//           videoId: result.id,
//           status: 'completed',
//           metadata: result
//         };
//       } else if (result && result.images && result.images.length > 0) {
//         console.warn('Fal.ai returned images instead of video, using first image as fallback');
//         return {
//           videoUrl: result.images[0].url,
//           videoId: result.id || Date.now(),
//           status: 'completed',
//           metadata: result,
//           isImageFallback: true
//         };
//       } else {
//         console.error('Invalid fal.ai response - no video or images field:', result);
//         throw new Error('Invalid response from fal.ai');
//       }
//     } catch (error) {
//       console.error('Fal.ai API error:', error.message);
//       console.error('Error details:', error);
//       throw error;
//     }
//   }

//   async callFalWithRetry(payload) {
//     let lastError;

//     for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
//       try {
//         return await this.callFal(payload);
//       } catch (error) {
//         lastError = error;
        
//         if (this.isRetryableError(error) && attempt < this.maxRetries) {
//           const delay = this.retryDelay * Math.pow(2, attempt - 1);
//           await this.sleep(delay);
//           continue;
//         }
        
//         throw error;
//       }
//     }

//     throw lastError;
//   }

//   isRetryableError(error) {
//     if (!error.response) {
//       return true; // Network error
//     }

//     const status = error.response.status;
    
//     // Retry on 429 (rate limit), 5xx (server errors), and some 4xx errors
//     return status === 429 || 
//            status >= 500 || 
//            status === 408 || // Request timeout
//            status === 413;   // Payload too large
//   }

//   sleep(ms) {
//     return new Promise(resolve => setTimeout(resolve, ms));
//   }

//   // Check if a model supports images
//   supportsImages(videoModel) {
//     const model = VideoService.getAvailableModels()[videoModel];
//     return model ? model.supportsImages : false;
//   }

//   // Get maximum number of images supported by a model
//   getMaxImages(videoModel) {
//     const model = VideoService.getAvailableModels()[videoModel];
//     return model ? model.maxImages : 0;
//   }

//   // Get models that support images
//   getImageSupportedModels() {
//     return Object.entries(VideoService.getAvailableModels())
//       .filter(([_, model]) => model.supportsImages)
//       .reduce((acc, [key, model]) => {
//         acc[key] = model;
//         return acc;
//       }, {});
//   }
// }

// // Export both the instance and the class to allow access to static methods
// const videoServiceInstance = new VideoService();
// module.exports = videoServiceInstance;
// module.exports.VideoService = VideoService;


const axios = require('axios');
const falAI = require('@fal-ai/serverless-client');
const spacesService = require('./spacesService');

class VideoService {
  constructor() {
    this.waveSpeedApiKey = process.env.WAVESPEED_API_KEY;
    this.falApiKey = process.env.FAL_API_KEY || process.env.FAL_AI_KEY;
    this.maxRetries = 1;
    this.retryDelay = 2000;
    
    this.creditStatus = {
      lastChecked: null,
      hasCredits: true,
      errorMessage: null
    };
    
    if (this.falApiKey) {
      falAI.config({
        credentials: this.falApiKey
      });
      this.fal = falAI;
    }
  }

  async checkWaveSpeedCredits() {
    try {
      const now = Date.now();
      if (this.creditStatus.lastChecked && (now - this.creditStatus.lastChecked) < 300000) {
        return this.creditStatus;
      }

      if (!this.waveSpeedApiKey) {
        this.creditStatus = {
          lastChecked: now,
          hasCredits: false,
          errorMessage: 'WaveSpeed API key not configured'
        };
        return this.creditStatus;
      }

      const testPayload = {
        prompt: 'test',
        aspect_ratio: '16:9',
        duration: 1,
        resolution: '480p'
      };

      const response = await axios.post('https://api.wavespeed.ai/api/v3/google/veo3-fast', testPayload, {
        headers: {
          'Authorization': `Bearer ${this.waveSpeedApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      this.creditStatus = {
        lastChecked: now,
        hasCredits: true,
        errorMessage: null
      };
      return this.creditStatus;

    } catch (error) {
      let errorMessage = 'Unknown error';
      let hasCredits = false;

      if (error.response) {
        if (error.response.status === 400 && error.response.data?.message?.includes('Insufficient credits')) {
          errorMessage = 'Insufficient credits';
          hasCredits = false;
        } else if (error.response.status === 401) {
          errorMessage = 'Invalid API key';
          hasCredits = false;
        } else if (error.response.status === 429) {
          errorMessage = 'Rate limit exceeded';
          hasCredits = false;
        } else {
          errorMessage = `API Error: ${error.response.status}`;
          hasCredits = true; // Assume credits exist for other errors
        }
      } else if (error.request) {
        errorMessage = 'No response received';
        hasCredits = false;
      } else {
        errorMessage = error.message;
        hasCredits = false;
      }

      this.creditStatus = {
        lastChecked: Date.now(),
        hasCredits,
        errorMessage
      };
      return this.creditStatus;
    }
  }

  // Available video models - Only working models from actual API tests
  static getAvailableModels() {
    return {
      // Working fal.ai image models (can be used as video fallbacks)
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
        isImageFallback: true,
        category: 'text-to-image'
      },
      'fal-imagen3': {
        id: 'fal-ai/imagen3',
        name: 'Fal.ai Imagen 3',
        provider: 'Fal.ai',
        description: 'Google\'s high-quality image model',
        supportsImages: true,
        maxImages: 1,
        service: 'fal',
        available: true,
        isImageFallback: true,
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
        isImageFallback: true,
        category: 'text-to-image'
      },
      'fal-fast-sdxl': {
        id: 'fal-ai/fast-sdxl',
        name: 'Fal.ai Fast SDXL',
        provider: 'Fal.ai',
        description: 'Fast SDXL variant for image generation',
        supportsImages: true,
        maxImages: 1,
        service: 'fal',
        available: true,
        isImageFallback: true,
        category: 'text-to-image'
      },
      
      // WaveSpeed models (using correct API format)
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/t2v-480p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/t2v-480p-ultra-fast'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/t2v-720p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-pro-t2v-480p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-lite-i2v-720p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-pro-i2v-480p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/bytedance/seedance-v1-pro-i2v-720p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-5b-720p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-720p'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-480p-ultra-fast'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-480p-lora'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/i2v-5b-720p-lora'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2/fun-control'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/minimax/hailuo-02/i2v-standard'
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/pixverse/pixverse-v4.5-i2v'
      },
      'kling-v2.1-i2v-standard': {
        id: 'kling-v2.1-i2v-standard',
        name: 'Kling V2.1 Image-to-Video',
        provider: 'kuaishou',
        description: 'Latest evolution of AI-powered video generation model',
        supportsImages: true,
        maxImages: 3,
        service: 'wavespeed',
        available: true,
        category: 'image-to-video',
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v2.1-i2v-standard'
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
        isImageModel: true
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
        apiEndpoint: 'https://api.wavespeed.ai/api/v3/google/veo3-fast'
      },
      // Fal.ai Video Models (need to verify availability)
      'fal-veo-3': {
        id: 'fal-ai/veo-3',
        name: 'Fal.ai Veo 3',
        provider: 'Google',
        description: 'High-quality video generation model',
        supportsImages: true,
        maxImages: 3,
        service: 'fal',
        available: false,
        category: 'text-to-video'
      },
      'fal-veo-3-fast': {
        id: 'fal-ai/veo-3-fast',
        name: 'Fal.ai Veo 3 Fast',
        provider: 'Google',
        description: 'Fast version of Veo 3 video generation',
        supportsImages: true,
        maxImages: 3,
        service: 'fal',
        available: false,
        category: 'text-to-video'
      },
      'fal-pika-2.2': {
        id: 'fal-ai/pika-2.2',
        name: 'Fal.ai Pika 2.2',
        provider: 'Pika Labs',
        description: 'Advanced video generation model',
        supportsImages: true,
        maxImages: 3,
        service: 'fal',
        available: false,
        category: 'text-to-video'
      },
      'fal-runway-gen-3': {
        id: 'fal-ai/runway-gen-3',
        name: 'Fal.ai Runway Gen-3',
        provider: 'Runway',
        description: 'Professional video generation model',
        supportsImages: true,
        maxImages: 3,
        service: 'fal',
        available: false,
        category: 'text-to-video'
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
      // 'wan-v2.2-al4b': {
      //   id: 'wavespeed-ai/wan-2.2',
      //   name: 'Wan V2.2 AL4B',
      //   provider: 'wavespeed-ai',
      //   description: 'Generate unlimited AI videos with Wan 2.2 A14B model',
      //   supportsImages: false,
      //   maxImages: 0,
      //   service: 'wavespeed',
      //   available: true,
      //   category: 'text-to-video',
      //   apiEndpoint: 'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.2',
      //   defaultParams: {
      //     prompt: '',
      //     duration: 5,
      //     guidance_scale: 7.5
      //   }
      // }
    };
  }

  async generateVideo(videoModel, prompt, referenceImages = [], options = {}) {
    console.log('=== Video Generation Debug ===');
    console.log('Video model:', videoModel);
    console.log('Prompt:', prompt);
    console.log('Reference images:', referenceImages);
    console.log('Options:', options);
    
    const model = VideoService.getAvailableModels()[videoModel];
    if (!model) {
      throw new Error(`Video model ${videoModel} not found`);
    }

    console.log('Model found:', model.name);
    console.log('Model service:', model.service);
    console.log('Model supports images:', model.supportsImages);
    console.log('Model max images:', model.maxImages);

    // Check if model is available
    if (model.available === false) {
      console.warn(`Model ${model.name} is not available, using fallback`);
      
      // Try to use a fallback model - find the first available fal.ai model
      const availableModels = VideoService.getAvailableModels();
      const fallbackModel = Object.values(availableModels).find(m => m.available === true && m.service === 'fal');
      
      if (fallbackModel) {
        console.log(`Using fallback model: ${fallbackModel.name}`);
        return this.generateWithFal(fallbackModel, prompt, referenceImages, options);
      } else {
        throw new Error(`Model ${model.name} is not available and no fallback found`);
      }
    }

    // Filter out null/undefined reference images and ensure they are valid URLs
    const validReferenceImages = (referenceImages || []).filter(img => {
      if (!img) return false;
      if (typeof img !== 'string') return false;
      const trimmed = img.trim();
      if (trimmed === '') return false;
      if (trimmed === 'null') return false;
      // Basic URL validation
      try {
        new URL(trimmed);
        return true;
      } catch {
        return false;
      }
    });
    console.log('Valid reference images:', validReferenceImages);

    // Validate image support
    if (validReferenceImages.length > 0 && !model.supportsImages) {
      throw new Error(`Model ${model.name} does not support reference images`);
    }

    if (validReferenceImages.length > model.maxImages) {
      throw new Error(`Model ${model.name} supports maximum ${model.maxImages} images`);
    }

    // Route to appropriate service
    if (model.service === 'wavespeed') {
      console.log('Routing to WaveSpeed service');
      return this.generateWithWaveSpeed(model, prompt, validReferenceImages, options);
    } else if (model.service === 'fal') {
      console.log('Routing to Fal.ai service');
      return this.generateWithFal(model, prompt, validReferenceImages, options);
    } else {
      throw new Error(`Unknown service: ${model.service}`);
    }
  }

  async generateWithWaveSpeed(model, prompt, referenceImages, options = {}) {
    console.log(`Generating video with WaveSpeed model: ${model.name}`);
    console.log('Reference images received:', referenceImages);
    console.log('Model supports images:', model.supportsImages);
    
    // Filter out null/undefined reference images and ensure they are valid URLs
    const validReferenceImages = (referenceImages || []).filter(img => {
      if (!img) return false;
      if (typeof img !== 'string') return false;
      const trimmed = img.trim();
      if (trimmed === '') return false;
      if (trimmed === 'null') return false;
      // Basic URL validation
      try {
        new URL(trimmed);
        return true;
      } catch {
        return false;
      }
    });
    
    console.log('Valid reference images:', validReferenceImages);
    
    // Determine if this is image-to-video or text-to-video
    const isImageToVideo = validReferenceImages && validReferenceImages.length > 0 && model.supportsImages;
    console.log('Is image-to-video:', isImageToVideo);
    
    try {
      
      let payload;
      
      if (model.id === 'wavespeed-ai/flux-dev-lora') {
        // Flux Dev LoRA specific payload
        payload = {
          prompt: prompt,
          image: validReferenceImages[0] || "",
          guidance_scale: options.guidance_scale || 3.5,
          loras: options.loras || [
            {
              path: "strangerzonehf/Flux-Super-Realism-LoRA",
              scale: 1
            }
          ],
          num_images: options.num_images || 1,
          num_inference_steps: options.num_inference_steps || 28,
          output_format: options.output_format || "jpeg",
          seed: options.seed || -1,
          size: options.size || "1024*1024",
          strength: options.strength || 0.8
        };
        console.log('Using flux-dev-lora specific payload format');
      } else if (model.id === 'google/veo3-fast') {
        // Veo3 Fast specific payload
        payload = {
          prompt: prompt,
          aspect_ratio: options.aspect_ratio || "16:9",
          duration: options.duration || 8,
          generate_audio: options.generate_audio || true,
          resolution: options.resolution || "720p"
        };
        console.log('Using veo3-fast specific payload format');
      } else if (isImageToVideo) {
        payload = {
          duration: options.duration || "5",
          guidance_scale: options.guidance_scale || 0.5,
          image: validReferenceImages[0], // Use the first valid image
          negative_prompt: options.negative_prompt || "blur, distort, and low quality",
          prompt: prompt
        };
      } else {
        payload = {
          provider: model.provider,
          model: model.id,
          prompt: prompt,
          camera_fixed: options.camera_fixed || false,
          duration: options.duration || 5,
          seed: options.seed || -1
        };
        console.log('Using text-to-video payload format');
      }

      console.log('WaveSpeed payload:', JSON.stringify(payload, null, 2));
      
      // Check credits before attempting generation
      const creditStatus = await this.checkWaveSpeedCredits();
      if (!creditStatus.hasCredits) {
        throw new Error(`WaveSpeed API Error: ${creditStatus.errorMessage}. Please check your account status at https://wavespeed.ai`);
      }
      
      const result = await this.callWaveSpeedWithRetry(payload, model, isImageToVideo);

      // Upload/generated URL to DO Spaces and replace URL if configured
      let finalUrl = result.videoUrl;
      try {
        console.log('[Spaces] Attempting upload for generated video:', result.videoUrl);
        const uploadRes = await spacesService.uploadFromUrlToSpaces(
          result.videoUrl,
          `videos/${new Date().toISOString().slice(0,10)}/${model.name.replace(/\s+/g,'-').toLowerCase()}-${Date.now()}.mp4`
        );
        if (uploadRes && uploadRes.url) {
          console.log('[Spaces] Replacing generated video URL with Spaces URL:', uploadRes.url);
          finalUrl = uploadRes.url;
        }
      } catch (_) {}

      return {
        videoUrl: finalUrl,
        videoId: result.videoId,
        status: result.status,
        metadata: {
          ...result.metadata,
          model: model.name,
          provider: model.provider,
          service: 'wavespeed',
          prompt: prompt,
          referenceImages: referenceImages || [],
          isImageToVideo: isImageToVideo
        }
      };
    } catch (error) {
      console.error('WaveSpeed generation failed:', error.message);
      console.error('Error stack:', error.stack);
      
      // If this was an image-to-video attempt and it failed, try text-to-video as fallback
      if (isImageToVideo && validReferenceImages.length === 0) {
        console.log('Image-to-video failed, but no valid images provided. This is expected behavior.');
      } else if (isImageToVideo) {
        console.log('Image-to-video failed, attempting text-to-video fallback...');
        try {
          // Try text-to-video as fallback
          const fallbackPayload = {
            provider: model.provider,
            model: model.id,
            prompt: prompt,
            camera_fixed: options.camera_fixed || false,
            duration: options.duration || 5,
            seed: options.seed || -1
          };
          
          const fallbackResult = await this.callWaveSpeedWithRetry(fallbackPayload, model, false);
          let finalUrl = fallbackResult.videoUrl;
          try {
            console.log('[Spaces] Attempting upload for fallback video:', fallbackResult.videoUrl);
            const uploadRes = await spacesService.uploadFromUrlToSpaces(
              fallbackResult.videoUrl,
              `videos/${new Date().toISOString().slice(0,10)}/${model.name.replace(/\s+/g,'-').toLowerCase()}-${Date.now()}.mp4`
            );
            if (uploadRes && uploadRes.url) {
              console.log('[Spaces] Replacing fallback URL with Spaces URL:', uploadRes.url);
              finalUrl = uploadRes.url;
            }
          } catch (_) {}
          console.log('Text-to-video fallback successful');
          
          return {
            videoUrl: finalUrl,
            videoId: fallbackResult.videoId,
            status: fallbackResult.status,
            metadata: {
              ...fallbackResult.metadata,
              model: model.name,
              provider: model.provider,
              service: 'wavespeed',
              prompt: prompt,
              referenceImages: referenceImages || [],
              isImageToVideo: false,
              fallbackUsed: true,
              originalError: error.message
            }
          };
        } catch (fallbackError) {
          console.error('Text-to-video fallback also failed:', fallbackError.message);
        }
      }
      
      // Return mock video with error details and better error classification
      const isCreditError = error.message.includes('Insufficient credits');
      const isApiError = error.message.includes('WaveSpeed API Error');
      
      return {
        videoUrl: 'https://example.com/mock-video.mp4',
        videoId: Date.now(),
        status: 'failed',
        metadata: {
          model: model.name,
          provider: model.provider,
          service: 'wavespeed',
          prompt: prompt,
          referenceImages: referenceImages || [],
          isMock: true,
          error: error.message,
          errorType: isCreditError ? 'insufficient_credits' : 
                    isApiError ? 'api_error' : 'unknown_error',
          userMessage: isCreditError ? 
            'Your WaveSpeed account has insufficient credits. Please top up to continue generating videos.' :
            'Video generation failed. Please try again or contact support if the issue persists.'
        }
      };
    }
  }

  async generateWithFal(model, prompt, referenceImages, options) {
    const payload = {
      prompt: prompt,
      model: model.id,
      width: options.width || 1920,
      height: options.height || 1080,
      duration: options.duration || 4,
      fps: options.fps || 24,
      ...(referenceImages.length > 0 && { image_urls: referenceImages })
    };

    try {
      return await this.callFalWithRetry(payload);
    } catch (error) {
      console.warn('Fal.ai generation failed, using mock video:', error.message);
      
      // Provide more specific error information
      let errorDetails = error.message;
      if (error.body && error.body.detail) {
        errorDetails = error.body.detail;
      } else if (error.status) {
        errorDetails = `HTTP ${error.status}: ${error.message}`;
      }
      
      // Return a mock video for testing purposes
      let mockUrl = "https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4";
      try {
        const uploaded = await spacesService.uploadFromUrlToSpaces(mockUrl, `videos/${new Date().toISOString().slice(0,10)}/mock-${Date.now()}.mp4`);
        if (uploaded && uploaded.url) mockUrl = uploaded.url;
      } catch (_) {}
      return {
        videoUrl: mockUrl,
        videoId: `mock-${Date.now()}`,
        status: 'completed',
        metadata: {
          model: model.id,
          prompt: prompt,
          isMock: true,
          error: errorDetails
        }
      };
    }
  }

  async callWaveSpeedWithRetry(payload, model, isImageToVideo) {
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.callWaveSpeed(payload, model, isImageToVideo);
      } catch (error) {
        lastError = error;
        
        if (this.isRetryableError(error) && attempt < this.maxRetries) {
          const delay = this.retryDelay * Math.pow(2, attempt - 1);
          await this.sleep(delay);
          continue;
        }
        
        throw error;
      }
    }

    throw lastError;
  }

  async callWaveSpeed(payload, model, isImageToVideo) {
    try {
      console.log('Calling WaveSpeed API with correct endpoint format...');
      console.log('Is image-to-video:', isImageToVideo);
      console.log('Model ID:', model.id);
      
      let endpoint;
      let requestPayload;
      
      // Handle specific model payload formats
      if (model.id === 'wavespeed-ai/flux-dev-lora') {
        // Flux Dev LoRA specific payload format
        endpoint = `https://api.wavespeed.ai/api/v3/wavespeed-ai/flux-dev-lora`;
        requestPayload = {
          enable_base64_output: false,
          enable_safety_checker: true,
          enable_sync_mode: false,
          guidance_scale: payload.guidance_scale || 3.5,
          image: payload.image || "",
          loras: payload.loras || [
            {
              path: "strangerzonehf/Flux-Super-Realism-LoRA",
              scale: 1
            }
          ],
          num_images: payload.num_images || 1,
          num_inference_steps: payload.num_inference_steps || 28,
          output_format: payload.output_format || "jpeg",
          prompt: payload.prompt,
          seed: payload.seed || -1,
          size: payload.size || "1024*1024",
          strength: payload.strength || 0.8
        };
        console.log('Using flux-dev-lora specific payload format');
      } else if (model.id === 'google/veo3-fast') {
        // Veo3 Fast specific payload format
        endpoint = `https://api.wavespeed.ai/api/v3/google/veo3-fast`;
        requestPayload = {
          aspect_ratio: payload.aspect_ratio || "16:9",
          duration: payload.duration || 8,
          generate_audio: payload.generate_audio || true,
          prompt: payload.prompt,
          resolution: payload.resolution || "720p"
        };
        console.log('Using veo3-fast specific payload format');
      } else if (isImageToVideo) {
        // Image-to-video endpoint format based on the sample curl
        // For now, use a known working endpoint for testing
        // TODO: Implement proper model ID mapping for different models
        let modelEndpointId = model.id;
        
        // Map specific models to their correct endpoint IDs
        const modelEndpointMapping = {
          'seedance-v1-lite-i2v-720p': 'kling-v2.1-i2v-standard', // Use known working endpoint for testing
          'seedance-v1-pro-i2v-480p': 'kling-v2.1-i2v-standard',   // Use known working endpoint for testing
          'seedance-v1-pro-i2v-720p': 'kling-v2.1-i2v-standard',   // Use known working endpoint for testing
        };
        
        if (modelEndpointMapping[model.id]) {
          modelEndpointId = modelEndpointMapping[model.id];
        }
        
        endpoint = `https://api.wavespeed.ai/api/v3/kwaivgi/${modelEndpointId}`;
        
        // Use the payload as-is for image-to-video (it's already in the correct format)
        requestPayload = payload;
        console.log('Using image-to-video endpoint format');
        console.log('Image-to-video endpoint:', endpoint);
        console.log('Original model ID:', model.id);
        console.log('Mapped endpoint ID:', modelEndpointId);
      } else {
        // Use the model's apiEndpoint directly
        endpoint = model.apiEndpoint;
        console.log('DEBUG: Setting endpoint from model.apiEndpoint (main method)');
        console.log('DEBUG: model.apiEndpoint =', model.apiEndpoint);
        console.log('DEBUG: model.provider =', model.provider);
        console.log('DEBUG: model.id =', model.id);
        console.log('DEBUG: endpoint after setting =', endpoint);
        
        requestPayload = {
          camera_fixed: payload.camera_fixed || false,
          duration: payload.duration || 5,
          image: payload.image || null,
          prompt: payload.prompt,
          seed: payload.seed || -1
        };

        // Remove null values
        Object.keys(requestPayload).forEach(key => {
          if (requestPayload[key] === null) {
            delete requestPayload[key];
          }
        });
        console.log('Using text-to-video endpoint format');
        console.log('Text-to-video endpoint:', endpoint);
        console.log('Model API endpoint:', model.apiEndpoint);
      }

      console.log(`WaveSpeed endpoint: ${endpoint}`);
      console.log('DEBUG: Final endpoint before API call:', endpoint);
      console.log('DEBUG: typeof endpoint:', typeof endpoint);
      console.log('DEBUG: endpoint.length:', endpoint.length);
      console.log('Request payload:', JSON.stringify(requestPayload, null, 2));
      console.log('WaveSpeed API key configured:', !!this.waveSpeedApiKey);
      
      if (!this.waveSpeedApiKey) {
        throw new Error('WaveSpeed API key not configured. Please set WAVESPEED_API_KEY environment variable.');
      }
      
      const response = await axios.post(endpoint, requestPayload, {
        headers: {
          'Authorization': `Bearer ${this.waveSpeedApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 120000 // 2 minute timeout for video generation
      });

      console.log('WaveSpeed API response status:', response.status);
      console.log('WaveSpeed API response:', JSON.stringify(response.data, null, 2));

      // Handle WaveSpeed polling-based response
      if (response.data && response.data.data && response.data.data.id) {
        const predictionId = response.data.data.id;
        const getUrl = response.data.data.urls?.get;
        
        console.log('Prediction ID:', predictionId);
        console.log('Polling URL:', getUrl);
        
        if (getUrl) {
          // Poll for completion with progress callback
          const result = await this.pollWaveSpeedResult(getUrl, predictionId, 120, async (progress, status) => {
            // This will be called during polling to update progress
            console.log(`Progress update: ${progress}% (${status})`);
          });
          return result;
        } else {
          throw new Error('No polling URL provided in WaveSpeed response');
        }
      } else {
        throw new Error('Invalid response from WaveSpeed API - no prediction ID');
      }
    } catch (error) {
      console.error('WaveSpeed API error:', error.message);
      
      // Enhanced error handling for better user feedback
      if (error.response) {
        console.error('Status:', error.response.status);
        console.error('Data:', JSON.stringify(error.response.data, null, 2));
        console.error('Headers:', error.response.headers);
        
        // Handle specific error cases with user-friendly messages
        if (error.response.status === 400) {
          const errorData = error.response.data;
          if (errorData.message && errorData.message.includes('Insufficient credits')) {
            throw new Error('WaveSpeed API Error: Insufficient credits. Please top up your WaveSpeed account to continue generating videos. Visit https://wavespeed.ai to add credits.');
          } else if (errorData.message) {
            throw new Error(`WaveSpeed API Error: ${errorData.message}`);
          }
        } else if (error.response.status === 401) {
          throw new Error('WaveSpeed API Error: Invalid API key. Please check your WAVESPEED_API_KEY configuration.');
        } else if (error.response.status === 429) {
          throw new Error('WaveSpeed API Error: Rate limit exceeded. Please wait a moment before trying again.');
        } else if (error.response.status >= 500) {
          throw new Error('WaveSpeed API Error: Service temporarily unavailable. Please try again later.');
        }
      } else if (error.request) {
        console.error('Request was made but no response received:', error.request);
        throw new Error('WaveSpeed API Error: No response received. Please check your internet connection and try again.');
      } else {
        console.error('Error setting up request:', error.message);
        throw new Error(`WaveSpeed API Error: ${error.message}`);
      }
      
      // Fallback error
      throw error;
    }
  }

  async pollWaveSpeedResult(getUrl, predictionId, maxAttempts = 120, progressCallback = null) {
    console.log(`Polling WaveSpeed result for prediction ${predictionId}...`);
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`Polling attempt ${attempt}/${maxAttempts}...`);
        
        const response = await axios.get(getUrl, {
          headers: {
            'Authorization': `Bearer ${this.waveSpeedApiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000 // 30 second timeout for polling
        });

        console.log('Polling response:', JSON.stringify(response.data, null, 2));

        if (response.data && response.data.data) {
          const data = response.data.data;
          
          // Calculate progress based on attempt number and status
          const baseProgress = 20; // Start from 20% after initial API call
          const progressIncrement = 60 / maxAttempts; // Distribute 60% across all attempts
          const currentProgress = Math.min(baseProgress + (attempt * progressIncrement), 80);
          
          // Update progress in database if callback provided
          if (progressCallback) {
            await progressCallback(currentProgress, data.status);
          }
          
          // Check for completed status with outputs
          if (data.status === 'completed' && data.outputs && data.outputs.length > 0) {
            // Video generation completed
            const videoUrl = data.outputs[0];
            console.log('🎉 Video generation completed! URL:', videoUrl);
            
            // Update final progress
            if (progressCallback) {
              await progressCallback(100, 'completed');
            }
            
            return {
              videoUrl: videoUrl,
              videoId: predictionId,
              status: 'completed',
              metadata: data
            };
          } else if (data.status === 'succeeded' && data.outputs && data.outputs.length > 0) {
            // Alternative completed status
            const videoUrl = data.outputs[0];
            console.log('🎉 Video generation succeeded! URL:', videoUrl);
            
            // Update final progress
            if (progressCallback) {
              await progressCallback(100, 'completed');
            }
            
            return {
              videoUrl: videoUrl,
              videoId: predictionId,
              status: 'completed',
              metadata: data
            };
          } else if (data.status === 'failed') {
            console.log('❌ Generation failed:', data.error);
            
            // Update failed progress
            if (progressCallback) {
              await progressCallback(0, 'failed');
            }
            
            throw new Error(`WaveSpeed generation failed: ${data.error || 'Unknown error'}`);
          } else if (data.status === 'processing' || data.status === 'created') {
            // Still processing, wait and try again
            if (attempt < maxAttempts) {
              // Increase wait time progressively
              const waitTime = Math.min(5000 + (attempt * 1000), 15000); // 5-15 seconds
              console.log(`Waiting ${waitTime}ms before next poll... (Progress: ${currentProgress.toFixed(1)}%)`);
              await this.sleep(waitTime);
              continue;
            } else {
              // Update timeout progress
              if (progressCallback) {
                await progressCallback(0, 'failed');
              }
              throw new Error('WaveSpeed generation timed out after 10 minutes');
            }
          } else {
            console.log(`Status: ${data.status} - outputs:`, data.outputs?.length || 0);
            // If we have outputs even with unknown status, consider it completed
            if (data.outputs && data.outputs.length > 0) {
              const videoUrl = data.outputs[0];
              console.log('🎉 Video generation completed with outputs! URL:', videoUrl);
              
              // Update final progress
              if (progressCallback) {
                await progressCallback(100, 'completed');
              }
              
              return {
                videoUrl: videoUrl,
                videoId: predictionId,
                status: 'completed',
                metadata: data
              };
            }
          }
        }
      } catch (error) {
        console.error(`Polling attempt ${attempt} failed:`, error.message);
        if (attempt === maxAttempts) {
          // Update failed progress
          if (progressCallback) {
            await progressCallback(0, 'failed');
          }
          throw error;
        }
        // Wait before retry, with exponential backoff
        const waitTime = Math.min(5000 + (attempt * 1000), 15000);
        await this.sleep(waitTime);
      }
    }
    
    // Update timeout progress
    if (progressCallback) {
      await progressCallback(0, 'failed');
    }
    throw new Error('WaveSpeed polling timed out after 10 minutes');
  }

  async callFalWithRetry(payload) {
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.callFal(payload);
      } catch (error) {
        lastError = error;
        
        if (this.isRetryableError(error) && attempt < this.maxRetries) {
          const delay = this.retryDelay * Math.pow(2, attempt - 1);
          await this.sleep(delay);
          continue;
        }
        
        throw error;
      }
    }

    throw lastError;
  }

  async callFal(payload) {
    console.log('Calling fal.ai with payload:', JSON.stringify(payload, null, 2));
    
    if (!this.falApiKey) {
      console.error('Fal.ai API key not configured');
      throw new Error('Fal.ai API key not configured. Please check your FAL_API_KEY.');
    }
    
    try {
      // Use fal.ai video generation model with correct format
      const result = await falAI.run(payload.model, {
        input: {
          prompt: payload.prompt,
          image_url: payload.image_urls?.[0] || null,
          width: payload.width || 1920,
          height: payload.height || 1080,
          duration: payload.duration || 4,
          fps: payload.fps || 24
        }
      });

      console.log('Fal.ai response:', JSON.stringify(result, null, 2));

      if (result && result.video) {
        let finalUrl = result.video;
        try {
          const uploadRes = await spacesService.uploadFromUrlToSpaces(
            result.video,
            `videos/${new Date().toISOString().slice(0,10)}/${(model.id||'fal').replace(/\s+/g,'-').toLowerCase()}-${Date.now()}.mp4`
          );
          if (uploadRes && uploadRes.url) finalUrl = uploadRes.url;
        } catch (_) {}
        return {
          videoUrl: finalUrl,
          videoId: result.id,
          status: 'completed',
          metadata: result
        };
      } else if (result && result.images && result.images.length > 0) {
        // Fallback: if we get images instead of video, return the first image as a mock video
        console.warn('Fal.ai returned images instead of video, using first image as fallback');
        return {
          videoUrl: result.images[0].url,
          videoId: result.id || Date.now(),
          status: 'completed',
          metadata: result,
          isImageFallback: true
        };
      } else {
        console.error('Invalid fal.ai response - no video or images field:', result);
        throw new Error('Invalid response from fal.ai');
      }
    } catch (error) {
      console.error('Fal.ai API error:', error.message);
      console.error('Error details:', error);
      throw error;
    }
  }

  isRetryableError(error) {
    if (!error.response) {
      return true; // Network error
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

  // Check if a model supports images
  supportsImages(videoModel) {
    const model = VideoService.getAvailableModels()[videoModel];
    return model ? model.supportsImages : false;
  }

  // Get maximum number of images supported by a model
  getMaxImages(videoModel) {
    const model = VideoService.getAvailableModels()[videoModel];
    return model ? model.maxImages : 0;
  }

  // Get models that support images
  getImageSupportedModels() {
    return Object.entries(VideoService.getAvailableModels())
      .filter(([_, model]) => model.supportsImages)
      .reduce((acc, [key, model]) => {
        acc[key] = model;
        return acc;
      }, {});
  }

  // Get only available models
  getAvailableModelsOnly() {
    return Object.entries(VideoService.getAvailableModels())
      .filter(([_, model]) => model.available !== false)
      .reduce((acc, [key, model]) => {
        acc[key] = model;
        return acc;
      }, {});
  }

  // Test fal.ai connection and available models
  async testFalConnection() {
    if (!this.falApiKey) {
      return {
        success: false,
        error: 'Fal.ai API key not configured',
        details: 'Please set FAL_API_KEY or FAL_AI_KEY environment variable'
      };
    }

    try {
      // Test with a simple model that should exist
      const testResult = await falAI.run('fal-ai/flux-1', {
        input: {
          prompt: 'test'
        }
      });
      
      return {
        success: true,
        message: 'Fal.ai connection successful',
        testResult: testResult
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        details: error.body?.detail || 'Unknown error',
        status: error.status
      };
    }
  }

  // Get available fal.ai video models
  async getFalVideoModels() {
    if (!this.falApiKey) {
      return {
        success: false,
        error: 'Fal.ai API key not configured'
      };
    }

    try {
      // This would require fal.ai to provide a list endpoint
      // For now, return the models we know about
      const falModels = Object.entries(VideoService.getAvailableModels())
        .filter(([_, model]) => model.service === 'fal')
        .reduce((acc, [key, model]) => {
          acc[key] = model;
          return acc;
        }, {});

      return {
        success: true,
        models: falModels
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Queue management for multiple video generations with progress updates
  async generateMultipleVideosWithProgress(generations, generationId, VideoGenerationModel) {
    const results = [];
    const errors = [];
    const totalVideos = generations.length;

    for (let i = 0; i < generations.length; i++) {
      const generation = generations[i];
      try {
        // Update progress before starting this video
        const progress = Math.round(10 + (i / totalVideos) * 70); // 10% to 80%
        if (VideoGenerationModel && generationId) {
          console.log(`Updating progress to ${progress}% for generation ${generationId}`);
          await VideoGenerationModel.updateGeneration(generationId, {
            progress: progress
          });
        }
        
        console.log(`Generating video ${i + 1}/${totalVideos}, progress: ${progress}%`);
        
        // Generate video with detailed progress updates
        const result = await this.generateVideoWithDetailedProgress(
          generation.videoModel,
          generation.prompt,
          generation.referenceImages,
          generation.options,
          generationId,
          VideoGenerationModel,
          i,
          totalVideos
        );
        
        results.push({
          ...generation,
          result
        });
        
        // Update progress after completing this video
        const completedProgress = Math.round(10 + ((i + 1) / totalVideos) * 70);
        if (VideoGenerationModel && generationId) {
          await VideoGenerationModel.updateGeneration(generationId, {
            progress: completedProgress
          });
        }
        
        console.log(`Completed video ${i + 1}/${totalVideos}, progress: ${completedProgress}%`);
      } catch (error) {
        console.error(`Error generating video ${i + 1}/${totalVideos}:`, error);
        errors.push({
          ...generation,
          error: error.message
        });
      }
    }

    return { results, errors };
  }

  // Generate video with detailed progress updates
  async generateVideoWithDetailedProgress(videoModel, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos) {
    const model = VideoService.getAvailableModels()[videoModel];
    if (!model) {
      throw new Error(`Video model ${videoModel} not found`);
    }

    // Update progress to show video is starting
    const startProgress = Math.round(10 + (videoIndex / totalVideos) * 70);
    if (VideoGenerationModel && generationId) {
      await VideoGenerationModel.updateGeneration(generationId, {
        progress: startProgress
      });
    }

    // Update progress to show API call is being made
    const apiProgress = Math.round(10 + (videoIndex / totalVideos) * 70 + 3);
    if (VideoGenerationModel && generationId) {
      await VideoGenerationModel.updateGeneration(generationId, {
        progress: apiProgress
      });
    }

    // Update progress to show video generation is in progress
    const generatingProgress = Math.round(10 + (videoIndex / totalVideos) * 70 + 6);
    if (VideoGenerationModel && generationId) {
      await VideoGenerationModel.updateGeneration(generationId, {
        progress: generatingProgress
      });
    }

    // Generate the actual video with progress tracking
    const result = await this.generateVideoWithProgressTracking(videoModel, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos);

    // Update progress to show video is processing
    const processingProgress = Math.round(10 + (videoIndex / totalVideos) * 70 + 12);
    if (VideoGenerationModel && generationId) {
      await VideoGenerationModel.updateGeneration(generationId, {
        progress: processingProgress
      });
    }

    return result;
  }

  // Generate video with real-time progress tracking
  async generateVideoWithProgressTracking(videoModel, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos) {
    const model = VideoService.getAvailableModels()[videoModel];
    if (!model) {
      throw new Error(`Video model ${videoModel} not found`);
    }

    // Route to appropriate service with progress tracking
    if (model.service === 'wavespeed') {
      console.log('Generating video with WaveSpeed and progress tracking');
      return this.generateWithWaveSpeedWithProgress(model, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos);
    } else if (model.service === 'fal') {
      console.log('Generating video with Fal.ai and progress tracking');
      return this.generateWithFalWithProgress(model, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos);
    } else {
      throw new Error(`Unknown service: ${model.service}`);
    }
  }

  // Generate with WaveSpeed and real-time progress tracking
  async generateWithWaveSpeedWithProgress(model, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos) {
    console.log(`Generating video with WaveSpeed model: ${model.name} with progress tracking`);
    
    // Filter out null/undefined reference images and ensure they are valid URLs
    const validReferenceImages = (referenceImages || []).filter(img => {
      if (!img) return false;
      if (typeof img !== 'string') return false;
      const trimmed = img.trim();
      if (trimmed === '') return false;
      if (trimmed === 'null') return false;
      // Basic URL validation
      try {
        new URL(trimmed);
        return true;
      } catch {
        return false;
      }
    });
    
    console.log('Valid reference images:', validReferenceImages);
    
    // Determine if this is image-to-video or text-to-video
    const isImageToVideo = validReferenceImages && validReferenceImages.length > 0 && model.supportsImages;
    console.log('Is image-to-video:', isImageToVideo);
    
    try {
      let payload;
      
      if (model.id === 'wavespeed-ai/flux-dev-lora') {
        // Flux Dev LoRA specific payload
        payload = {
          prompt: prompt,
          image: validReferenceImages[0] || "",
          guidance_scale: options.guidance_scale || 3.5,
          loras: options.loras || [
            {
              path: "strangerzonehf/Flux-Super-Realism-LoRA",
              scale: 1
            }
          ],
          num_images: options.num_images || 1,
          num_inference_steps: options.num_inference_steps || 28,
          output_format: options.output_format || "jpeg",
          seed: options.seed || -1,
          size: options.size || "1024*1024",
          strength: options.strength || 0.8
        };
        console.log('Using flux-dev-lora specific payload format');
      } else if (model.id === 'google/veo3-fast') {
        // Veo3 Fast specific payload
        payload = {
          prompt: prompt,
          aspect_ratio: options.aspect_ratio || "16:9",
          duration: options.duration || 8,
          generate_audio: options.generate_audio || true,
          resolution: options.resolution || "720p"
        };
        console.log('Using veo3-fast specific payload format');
      } else if (isImageToVideo) {
        payload = {
          duration: options.duration || "5",
          guidance_scale: options.guidance_scale || 0.5,
          image: validReferenceImages[0], // Use the first valid image
          negative_prompt: options.negative_prompt || "blur, distort, and low quality",
          prompt: prompt
        };
      } else {
        payload = {
          provider: model.provider,
          model: model.id,
          prompt: prompt,
          camera_fixed: options.camera_fixed || false,
          duration: options.duration || 5,
          seed: options.seed || -1
        };
        console.log('Using text-to-video payload format');
      }

      console.log('WaveSpeed payload:', JSON.stringify(payload, null, 2));
      
      // Check credits before attempting generation
      const creditStatus = await this.checkWaveSpeedCredits();
      if (!creditStatus.hasCredits) {
        throw new Error(`WaveSpeed API Error: ${creditStatus.errorMessage}. Please check your account status at https://wavespeed.ai`);
      }
      
      // Call WaveSpeed with progress tracking
      const result = await this.callWaveSpeedWithProgressTracking(payload, model, isImageToVideo, generationId, VideoGenerationModel, videoIndex, totalVideos);

      // Upload to Spaces and replace URL
      let finalUrl = result.videoUrl;
      try {
        console.log('[Spaces] Attempting upload for progress-tracked video:', result.videoUrl);
        const uploadRes = await spacesService.uploadFromUrlToSpaces(
          result.videoUrl,
          `videos/${new Date().toISOString().slice(0,10)}/${model.name.replace(/\s+/g,'-').toLowerCase()}-${Date.now()}.mp4`
        );
        if (uploadRes && uploadRes.url) {
          console.log('[Spaces] Replacing progress-tracked URL with Spaces URL:', uploadRes.url);
          finalUrl = uploadRes.url;
        }
      } catch (_) {}

      return {
        videoUrl: finalUrl,
        videoId: result.videoId,
        status: result.status,
        metadata: {
          ...result.metadata,
          model: model.name,
          provider: model.provider,
          service: 'wavespeed',
          prompt: prompt,
          referenceImages: referenceImages || [],
          isImageToVideo: isImageToVideo
        }
      };
    } catch (error) {
      console.error('WaveSpeed generation with progress tracking failed:', error.message);
      throw error;
    }
  }

  // Call WaveSpeed with progress tracking
  async callWaveSpeedWithProgressTracking(payload, model, isImageToVideo, generationId, VideoGenerationModel, videoIndex, totalVideos) {
    try {
      console.log('Calling WaveSpeed API with progress tracking...');
      console.log('Is image-to-video:', isImageToVideo);
      console.log('Model ID:', model.id);
      
      let endpoint;
      let requestPayload;
      
      // Handle specific model payload formats (same as before)
      if (model.id === 'wavespeed-ai/flux-dev-lora') {
        endpoint = `https://api.wavespeed.ai/api/v3/wavespeed-ai/flux-dev-lora`;
        requestPayload = {
          enable_base64_output: false,
          enable_safety_checker: true,
          enable_sync_mode: false,
          guidance_scale: payload.guidance_scale || 3.5,
          image: payload.image || "",
          loras: payload.loras || [
            {
              path: "strangerzonehf/Flux-Super-Realism-LoRA",
              scale: 1
            }
          ],
          num_images: payload.num_images || 1,
          num_inference_steps: payload.num_inference_steps || 28,
          output_format: payload.output_format || "jpeg",
          prompt: payload.prompt,
          seed: payload.seed || -1,
          size: payload.size || "1024*1024",
          strength: payload.strength || 0.8
        };
      } else if (model.id === 'google/veo3-fast') {
        endpoint = `https://api.wavespeed.ai/api/v3/google/veo3-fast`;
        requestPayload = {
          aspect_ratio: payload.aspect_ratio || "16:9",
          duration: payload.duration || 8,
          generate_audio: payload.generate_audio || true,
          prompt: payload.prompt,
          resolution: payload.resolution || "720p"
        };
      } else if (isImageToVideo) {
        let modelEndpointId = model.id;
        const modelEndpointMapping = {
          'seedance-v1-lite-i2v-720p': 'kling-v2.1-i2v-standard',
          'seedance-v1-pro-i2v-480p': 'kling-v2.1-i2v-standard',
          'seedance-v1-pro-i2v-720p': 'kling-v2.1-i2v-standard',
        };
        
        if (modelEndpointMapping[model.id]) {
          modelEndpointId = modelEndpointMapping[model.id];
        }
        
        endpoint = `https://api.wavespeed.ai/api/v3/kwaivgi/${modelEndpointId}`;
        requestPayload = payload;
      } else {
        endpoint = model.apiEndpoint;
        console.log('DEBUG: Setting endpoint from model.apiEndpoint');
        console.log('DEBUG: model.apiEndpoint =', model.apiEndpoint);
        console.log('DEBUG: model.provider =', model.provider);
        console.log('DEBUG: model.id =', model.id);
        console.log('DEBUG: endpoint after setting =', endpoint);
        
        requestPayload = {
          camera_fixed: payload.camera_fixed || false,
          duration: payload.duration || 5,
          image: payload.image || null,
          prompt: payload.prompt,
          seed: payload.seed || -1
        };

        // Remove null values
        Object.keys(requestPayload).forEach(key => {
          if (requestPayload[key] === null) {
            delete requestPayload[key];
          }
        });
      }

      console.log(`WaveSpeed endpoint: ${endpoint}`);
      console.log('Request payload:', JSON.stringify(requestPayload, null, 2));
      
      if (!this.waveSpeedApiKey) {
        throw new Error('WaveSpeed API key not configured. Please set WAVESPEED_API_KEY environment variable.');
      }
      
      const response = await axios.post(endpoint, requestPayload, {
        headers: {
          'Authorization': `Bearer ${this.waveSpeedApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 120000 // 2 minute timeout for video generation
      });

      console.log('WaveSpeed API response status:', response.status);
      console.log('WaveSpeed API response:', JSON.stringify(response.data, null, 2));

      // Handle WaveSpeed polling-based response with progress tracking
      if (response.data && response.data.data && response.data.data.id) {
        const predictionId = response.data.data.id;
        const getUrl = response.data.data.urls?.get;
        
        console.log('Prediction ID:', predictionId);
        console.log('Polling URL:', getUrl);
        
        if (getUrl) {
          // Poll for completion with progress tracking
          const result = await this.pollWaveSpeedResult(getUrl, predictionId, 120, async (progress, status) => {
            // Update progress in database
            if (VideoGenerationModel && generationId) {
              const finalProgress = Math.round(10 + (videoIndex / totalVideos) * 70 + (progress * 0.2)); // Scale progress to fit in the remaining 20%
              await VideoGenerationModel.updateGeneration(generationId, {
                progress: finalProgress,
                status: status === 'completed' ? 'completed' : 'generating'
              });
              console.log(`Updated progress for generation ${generationId}: ${finalProgress}% (${status})`);
            }
          });
          return result;
        } else {
          throw new Error('No polling URL provided in WaveSpeed response');
        }
      } else {
        throw new Error('Invalid response from WaveSpeed API - no prediction ID');
      }
    } catch (error) {
      console.error('WaveSpeed API error with progress tracking:', error.message);
      throw error;
    }
  }

  // Generate with Fal.ai and progress tracking (placeholder for now)
  async generateWithFalWithProgress(model, prompt, referenceImages, options, generationId, VideoGenerationModel, videoIndex, totalVideos) {
    // For now, just call the regular Fal.ai method
    // TODO: Implement progress tracking for Fal.ai
    return this.generateWithFal(model, prompt, referenceImages, options);
  }

  // Get service status including credit information
  async getServiceStatus() {
    const waveSpeedStatus = await this.checkWaveSpeedCredits();
    
    return {
      wavespeed: {
        available: !!this.waveSpeedApiKey,
        hasCredits: waveSpeedStatus.hasCredits,
        errorMessage: waveSpeedStatus.errorMessage,
        lastChecked: waveSpeedStatus.lastChecked
      },
      fal: {
        available: !!this.falApiKey
      }
    };
  }
}

// Export both the instance and the class to allow access to static methods
const videoServiceInstance = new VideoService();
module.exports = videoServiceInstance;
module.exports.VideoService = VideoService;
