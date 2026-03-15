const VideoGeneration = require("../models/VideoGeneration");
const RecentPrompt = require("../models/RecentPrompt");
const videoServiceInstance = require("../services/videoService");
const VideoService = videoServiceInstance.VideoService;
const LLMService = require("../services/llmService");
const SystemPrompt = require("../models/SystemPrompt");
const User = require("../models/User");
const { pool } = require('../config/database');
const spacesService = require('../services/spacesService');

// Compute UTC noon-aligned window start for quota periods
function getUtcNoonWindowStart(period) {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const date = now.getUTCDate();

  // Today at 12:00 UTC
  let windowStart = new Date(Date.UTC(year, month, date, 12, 0, 0, 0));

  if (period === 'week') {
    // ISO week start: Monday 12:00 UTC
    const day = now.getUTCDay(); // 0=Sun, 1=Mon, ...
    const daysSinceMonday = (day + 6) % 7; // Mon->0, Sun->6
    const mondayDate = new Date(Date.UTC(year, month, date - daysSinceMonday, 12, 0, 0, 0));
    windowStart = mondayDate;
    if (now < windowStart) {
      // If before this week's Monday noon, move to previous week's Monday noon
      windowStart = new Date(windowStart.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    return windowStart.toISOString();
  }

  // Default: day period
  if (now < windowStart) {
    // If before today's noon, use yesterday's noon
    windowStart = new Date(windowStart.getTime() - 24 * 60 * 60 * 1000);
  }
  return windowStart.toISOString();
}

class VideoController {
  // Get service status including credit information
  static async getServiceStatus(req, res) {
    try {
      const videoService = videoServiceInstance;
      const status = await videoService.getServiceStatus();
      res.json({ success: true, status });
    } catch (error) {
      console.error("Error getting service status:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get service status" });
    }
  }

  // Check video generation progress by generation ID
  static async getGenerationProgress(req, res) {
    try {
      const { generationId } = req.params;

      console.log(`Progress API called with generationId: ${generationId}`);

      if (!generationId) {
        return res.status(400).json({
          success: false,
          error: "Generation ID is required",
        });
      }

      // Get the generation from database using the ID field (not generation_id)
      const generation = await VideoGeneration.findById(generationId);
      console.log(`Found generation:`, generation);

      if (!generation) {
        console.log(`Generation not found for ID: ${generationId}`);
        return res.status(404).json({
          success: false,
          error: "Generation not found",
        });
      }

      // Return current status and progress
      const response = {
        success: true,
        generation: {
          id: generation.id,
          generationId: generation.id, // Use the same ID since there's no separate generation_id field
          status: generation.status,
          progress: generation.progress || 0,
          videoModel: generation.video_model,
          userPrompt: generation.user_prompt,
          selectedPrompts: generation.selected_prompts,
          referenceImages: generation.reference_images,
          generatedVideos: generation.generated_videos || [],
          selected_llms: generation.selected_llms,
          refined_prompts: generation.refined_prompts,
          createdAt: generation.created_at,
          updatedAt: generation.updated_at,
          error: generation.error,
        },
      };

      console.log(`Returning progress response:`, response);
      res.json(response);
    } catch (error) {
      console.error("Error getting generation progress:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get generation progress",
      });
    }
  }

  // Get available video models
  static async getVideoModels(req, res) {
    try {
      // Try to get models from the service, fallback to mock data if needed
      let models;
      try {
        models = VideoService.getAvailableModels();
      } catch (serviceError) {
        console.warn(
          "Service error, using fallback models:",
          serviceError.message
        );
        // Fallback to mock data
        models = {
          "seedance-v1-lite-i2v-720p": {
            id: "seedance-v1-lite-i2v-720p",
            name: "Seedance v1 Lite I2V 720p",
            provider: "ByteDance",
            description: "Lightweight image-to-video model from ByteDance",
            supportsImages: true,
            maxImages: 1,
            service: "wavespeed",
          },
          "seedance-1.0": {
            id: "seedance-1.0",
            name: "Seedance 1.0",
            provider: "ByteDance",
            description: "Fast, high-quality model from ByteDance",
            supportsImages: true,
            maxImages: 3,
            service: "wavespeed",
          },
          "veo-3": {
            id: "veo-3",
            name: "Veo 3",
            provider: "Google",
            description: "High-quality model from Google",
            supportsImages: true,
            maxImages: 3,
            service: "fal",
          },
          "veo-3-fast-preview": {
            id: "veo-3-fast-preview",
            name: "Veo 3 Fast Preview",
            provider: "Google",
            description: "Fast preview version of Veo 3",
            supportsImages: true,
            maxImages: 3,
            service: "fal",
          },
          "kling-2.1-master": {
            id: "kling-2.1-master",
            name: "Kling 2.1 Master",
            provider: "ByteDance",
            description: "Master version of Kling 2.1",
            supportsImages: true,
            maxImages: 3,
            service: "wavespeed",
          },
          "kling-2.0": {
            id: "kling-2.0",
            name: "Kling 2.0",
            provider: "ByteDance",
            description: "Frontier model from ByteDance",
            supportsImages: true,
            maxImages: 3,
            service: "wavespeed",
          },
          "wan-2.2-t2v-480p": {
            id: "wan-2.2-t2v-480p",
            name: "Wan 2.2 T2V 480p",
            provider: "ByteDance",
            description: "Text-to-video model from ByteDance",
            supportsImages: false,
            maxImages: 0,
            service: "wavespeed",
          },
          "kling-v2.1-i2v-standard": {
            id: "kling-v2.1-i2v-standard",
            name: "Kling v2.1 I2V Standard",
            provider: "ByteDance",
            description: "Standard image-to-video model from ByteDance",
            supportsImages: true,
            maxImages: 1,
            service: "wavespeed",
          },
        };
      }
      res.json({ success: true, models });
    } catch (error) {
      console.error("Error getting video models:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get video models" });
    }
  }

  // Get available video models
  static async getAvailableModels(req, res) {
    try {
      const videoService = videoServiceInstance;
      const availableModels = videoService.getAvailableModelsOnly();
      res.json({
        success: true,
        models: availableModels,
      });
    } catch (error) {
      console.error("Error getting available models:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get available models",
      });
    }
  }

  // Get available LLM models
  static async getLLMModels(req, res) {
    try {
      // Try to get models from the service, fallback to mock data if needed
      let models;
      try {
        models = LLMService.LLMService.getAvailableModels();
      } catch (serviceError) {
        console.warn(
          "Service error, using fallback LLM models:",
          serviceError.message
        );
        // Fallback to mock data
        models = {
          none: {
            id: "none",
            name: "None",
            provider: "None",
            maxTokens: 0,
            supportsImages: false,
          },
          "gpt-4o-mini": {
            id: "openai/gpt-4o-mini",
            name: "GPT-4o Mini",
            provider: "OpenAI",
            maxTokens: 16384,
            supportsImages: false,
          },
          "gpt-4o": {
            id: "openai/gpt-4o",
            name: "GPT-4o",
            provider: "OpenAI",
            maxTokens: 128000,
            supportsImages: true,
          },
          "gpt-4.1": {
            id: "openai/gpt-4.1",
            name: "GPT-4.1",
            provider: "OpenAI",
            maxTokens: 128000,
            supportsImages: true,
          },
          "claude-3.5-sonnet": {
            id: "anthropic/claude-3.5-sonnet",
            name: "Claude 3.5 Sonnet",
            provider: "Anthropic",
            maxTokens: 200000,
            supportsImages: false,
          },
          "claude-3.7-sonnet": {
            id: "anthropic/claude-3.7-sonnet",
            name: "Claude 3.7 Sonnet",
            provider: "Anthropic",
            maxTokens: 200000,
            supportsImages: false,
          },
          "claude-opus-4": {
            id: "anthropic/claude-opus-4",
            name: "Claude Opus 4",
            provider: "Anthropic",
            maxTokens: 200000,
            supportsImages: false,
          },
          "gemini-2.0-flash": {
            id: "google/gemini-2.0-flash-001",
            name: "Gemini 2.0 Flash",
            provider: "Google",
            maxTokens: 1048576,
            supportsImages: false,
          },
          "gemini-2.5-flash": {
            id: "google/gemini-2.5-flash-preview-05-20",
            name: "Gemini 2.5 Flash",
            provider: "Google",
            maxTokens: 1048576,
            supportsImages: false,
          },
          "gemini-2.5-pro": {
            id: "google/gemini-2.5-pro",
            name: "Gemini 2.5 Pro",
            provider: "Google",
            maxTokens: 1048576,
            supportsImages: false,
          },
          "deepseek-chat": {
            id: "deepseek/deepseek-chat-v3-0324",
            name: "DeepSeek Chat",
            provider: "DeepSeek",
            maxTokens: 32768,
            supportsImages: false,
          },
          "grok-3-beta": {
            id: "x-ai/grok-3-beta",
            name: "Grok 3 Beta",
            provider: "xAI",
            maxTokens: 131072,
            supportsImages: false,
          },
          "llama-3.3-70b": {
            id: "meta-llama/llama-3.3-70b-instruct",
            name: "Llama 3.3 70B",
            provider: "Meta",
            maxTokens: 8192,
            supportsImages: false,
          },
        };
      }
      res.json({ success: true, models });
    } catch (error) {
      console.error("Error getting LLM models:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get LLM models" });
    }
  }

  // Get system prompts
  static async getSystemPrompts(req, res) {
    try {
      let prompts;
      try {
        prompts = await SystemPrompt.getAll();
      } catch (dbError) {
        console.warn(
          "Database error, using fallback system prompts:",
          dbError.message
        );
        // Fallback to mock data with enhanced structure
        prompts = [
          {
            id: 1,
            name: "Google Best Practices",
            content:
              "You are a professional video prompt engineer. Your task is to refine user prompts for video generation while following Google's best practices for prompt engineering. Focus on clarity, specificity, and actionable details. Include camera movements, lighting, composition, and style details when relevant.",
            is_default: true,
            version: "1.0",
            author_initials: "DW",
            trials: 0,
            comment_count: 0,
            positive_ratings: 0,
            neutral_ratings: 0,
            negative_ratings: 0,
            wilson_lower_bound: 0.0,
            total_uses: 0,
            usage_percentage: 0.0,
            is_readonly: false,
            can_delete: true,
            date: "03-07-25",
          },
        ];
      }
      res.json({ success: true, prompts });
    } catch (error) {
      console.error("Error getting system prompts:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get system prompts" });
    }
  }

  // Create system prompt
  static async createSystemPrompt(req, res) {
    try {
      const { name, content, description, category, author_initials, version, created_by } =
        req.body;
      const userId = req.user.userId;
      
      console.log('Backend - Creating system prompt with data:', {
        name, content, description, category, author_initials, version, created_by, userId
      });

      if (!name || !content) {
        return res.status(400).json({
          success: false,
          error: "Name and content are required",
        });
      }

      let prompt;
      try {
        prompt = await SystemPrompt.create({
          name,
          content,
          description: description || "",
          category: category || "general",
          createdBy: created_by || userId, // Use provided created_by or fallback to current user
          author_initials: author_initials || "",
          version: version || "1.0", // Use provided version or default to 1.0
        });
      } catch (dbError) {
        console.warn("Database error, using fallback create:", dbError.message);
        // Fallback to mock data
        prompt = {
          id: Date.now(),
          name,
          content,
          description: description || "",
          category: category || "general",
          author: created_by || userId,
          author_initials: author_initials || "DW",
          version: version || "1.0",
          wilson_lower_bound: 0.0,
          total_uses: 0,
          usage_percentage: 0.0,
          trials: 0,
          comment_count: 0,
          positive_ratings: 0,
          neutral_ratings: 0,
          negative_ratings: 0,
          is_readonly: false,
          can_delete: true,
          date: new Date().toISOString().split("T")[0],
        };
      }

      console.log('Backend - Created prompt:', prompt);
      res.json({ success: true, prompt });
    } catch (error) {
      console.error("Error creating system prompt:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to create system prompt" });
    }
  }

  // Update system prompt
  static async updateSystemPrompt(req, res) {
    try {
      const { id } = req.params;
      const { name, content, description, category, author_initials } =
        req.body;
      const userId = req.user.userId;

      if (!name || !content) {
        return res.status(400).json({
          success: false,
          error: "Name and content are required",
        });
      }

      let prompt;
      try {
        // Check if prompt is readonly
        const existingPrompt = await SystemPrompt.findById(id);
        if (existingPrompt && existingPrompt.is_readonly) {
          return res.status(400).json({
            success: false,
            error: "Cannot edit read-only prompt. Please duplicate it first.",
          });
        }

        // Increment version
        const currentVersion = existingPrompt?.version || "1.0";
        const versionParts = currentVersion.split(".");
        const major = parseInt(versionParts[0]) || 0;
        const minor = parseInt(versionParts[1]) || 0;
        const newVersion = `${major}.${minor + 1}`;

        prompt = await SystemPrompt.update(id, {
          name,
          content,
          description: description || existingPrompt?.description,
          category: category || existingPrompt?.category,
          author_initials: author_initials || existingPrompt?.author_initials,
          version: newVersion,
        });
      } catch (dbError) {
        console.warn("Database error, using fallback update:", dbError.message);
        // Fallback to mock data
        prompt = {
          id: parseInt(id),
          name,
          content,
          description: description || "",
          category: category || "general",
          author: userId,
          author_initials: author_initials || "DW",
          version: "1.1",
          wilson_lower_bound: 0.0,
          total_uses: 0,
          usage_percentage: 0.0,
          trials: 0,
          comment_count: 0,
          positive_ratings: 0,
          neutral_ratings: 0,
          negative_ratings: 0,
          is_readonly: false,
          can_delete: true,
          date: new Date().toISOString().split("T")[0],
        };
      }

      res.json({ success: true, prompt });
    } catch (error) {
      console.error("Error updating system prompt:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to update system prompt" });
    }
  }

  // Duplicate system prompt
  static async duplicateSystemPrompt(req, res) {
    try {
      const { id } = req.params;
      const { newName, author_initials } = req.body;
      const userId = req.user.userId;

      let originalPrompt;
      try {
        originalPrompt = await SystemPrompt.findById(id);
      } catch (dbError) {
        console.warn("Database error, using fallback get:", dbError.message);
        // Fallback to mock data
        originalPrompt = {
          id: parseInt(id),
          name: "Default Video Prompt",
          content:
            "You are a creative assistant that generates high-quality videos. Create visually stunning and relevant videos based on the user's input.",
          author: "DW",
          author_initials: "DW",
          version: "1.0",
          wilson_lower_bound: 0.0,
          total_uses: 0,
          usage_percentage: 0.0,
          trials: 0,
          comment_count: 0,
          positive_ratings: 0,
          neutral_ratings: 0,
          negative_ratings: 0,
          is_readonly: false,
          can_delete: true,
          date: "03-07-25",
        };
      }

      let createdPrompt;
      try {
        createdPrompt = await SystemPrompt.duplicate(
          id,
          userId,
          newName,
          author_initials
        );
      } catch (dbError) {
        console.warn(
          "Database error, using fallback duplicate:",
          dbError.message
        );
        // Fallback to mock data
        const finalName = newName || `${originalPrompt.name} (Copy)`;
        const newVersion = newName ? "1.0" : "1.1";

        createdPrompt = {
          ...originalPrompt,
          id: Date.now(),
          name: finalName,
          author: userId,
          author_initials: author_initials || originalPrompt.author_initials,
          version: newVersion,
          wilson_lower_bound: 0.0,
          total_uses: 0,
          usage_percentage: 0.0,
          trials: 0,
          comment_count: 0,
          positive_ratings: 0,
          neutral_ratings: 0,
          negative_ratings: 0,
          is_readonly: false,
          can_delete: true,
          date: new Date().toISOString().split("T")[0],
        };
      }

      res.json({ success: true, prompt: createdPrompt });
    } catch (error) {
      console.error("Error duplicating system prompt:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to duplicate system prompt" });
    }
  }

  // Delete system prompt
  static async deleteSystemPrompt(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      // Check if user is admin
      const user = await User.findById(userId);
      if (!user || user.admin_flag !== "1") {
        return res.status(403).json({
          success: false,
          error: "Only admins can delete system prompts",
        });
      }

      try {
        await SystemPrompt.delete(id);
      } catch (dbError) {
        console.warn("Database error, using fallback delete:", dbError.message);
        // For mock data, we'll just return success
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting system prompt:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to delete system prompt" });
    }
  }

  // Owner delete system prompt (non-admin): requires ownership and zero trials
  static async deleteOwnSystemPrompt(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      // Load prompt
      let prompt;
      try {
        prompt = await SystemPrompt.findById(id);
      } catch (dbError) {
        console.warn('Database error loading prompt:', dbError.message);
        // Fallback: no prompt to check
      }

      if (!prompt) {
        return res.status(404).json({ success: false, error: 'Prompt not found' });
      }

      // Ownership check: createdBy or author_initials fallback
      const isOwnerById = (prompt.created_by || prompt.createdBy) && String(prompt.created_by || prompt.createdBy) === String(userId);
      const userInitials = (req.user.author || (req.user.name || '').slice(0, 2).toUpperCase());
      const isOwnerByInitials = prompt.author_initials && userInitials && prompt.author_initials === userInitials;
      if (!isOwnerById && !isOwnerByInitials) {
        return res.status(403).json({ success: false, error: 'Not owner' });
      }

      // Trials check
      const rawTrials = prompt.trials ?? prompt.total_uses ?? 0;
      const trials = typeof rawTrials === 'string' ? (rawTrials === '-' ? 0 : parseInt(rawTrials || '0', 10)) : (rawTrials || 0);
      if (trials !== 0) {
        return res.status(403).json({ success: false, error: 'Cannot delete: prompt has trials' });
      }

      try {
        await SystemPrompt.delete(id);
      } catch (dbError) {
        console.warn('Database error deleting prompt:', dbError.message);
        // For mock, treat as success
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Error owner-deleting system prompt:', error);
      res.status(500).json({ success: false, error: 'Failed to delete system prompt' });
    }
  }

  // Rate system prompt
  static async rateSystemPrompt(req, res) {
    try {
      const { id } = req.params;
      const { rating, comment } = req.body;
      const userId = req.user.userId;

      if (!rating || ![1, 2, 3].includes(rating)) {
        return res.status(400).json({
          success: false,
          error: "Rating must be 1 (positive), 2 (neutral), or 3 (negative)",
        });
      }

      let result;
      try {
        result = await SystemPrompt.addRating(id, userId, rating, comment);
      } catch (dbError) {
        console.warn("Database error, using fallback rating:", dbError.message);
        // Fallback to mock data
        result = {
          id: Date.now(),
          system_prompt_id: parseInt(id),
          user_id: userId,
          rating,
          comment,
          created_at: new Date().toISOString(),
        };
      }

      res.json({ success: true, rating: result });
    } catch (error) {
      console.error("Error rating system prompt:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to rate system prompt" });
    }
  }

  // Get system prompt ratings
  static async getSystemPromptRatings(req, res) {
    try {
      const { id } = req.params;

      let ratings;
      try {
        ratings = await SystemPrompt.getRatings(id);
      } catch (dbError) {
        console.warn(
          "Database error, using fallback ratings:",
          dbError.message
        );
        // Fallback to mock data
        ratings = [];
      }

      res.json({ success: true, ratings });
    } catch (error) {
      console.error("Error getting system prompt ratings:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get system prompt ratings" });
    }
  }

  // Get system prompt usage stats
  static async getSystemPromptUsageStats(req, res) {
    try {
      const { id } = req.params;

      let stats;
      try {
        stats = await SystemPrompt.getUsageStats(id);
      } catch (dbError) {
        console.warn(
          "Database error, using fallback usage stats:",
          dbError.message
        );
        // Fallback to mock data
        stats = {
          total_uses: 0,
          unique_users: 0,
        };
      }

      res.json({ success: true, stats });
    } catch (error) {
      console.error("Error getting system prompt usage stats:", error);
      res
        .status(500)
        .json({
          success: false,
          error: "Failed to get system prompt usage stats",
        });
    }
  }

  // Get version history
  static async getVersionHistory(req, res) {
    try {
      const { name } = req.params;

      let history;
      try {
        history = await SystemPrompt.getVersionHistory(name);
      } catch (dbError) {
        console.warn(
          "Database error, using fallback version history:",
          dbError.message
        );
        // Fallback to mock data
        history = [];
      }

      res.json({ success: true, history });
    } catch (error) {
      console.error("Error getting version history:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get version history" });
    }
  }

  // Get recent prompts for user
  static async getRecentPrompts(req, res) {
    try {
      const userId = req.user.userId;
      let prompts;
      try {
        prompts = await RecentPrompt.getByUserId(userId, 20);
      } catch (dbError) {
        console.warn(
          "Database error, using fallback recent prompts:",
          dbError.message
        );
        // Fallback to mock data
        prompts = [
          {
            user_prompt:
              "A Nigerian family sitting in front of the TV, laughing together. Living room, viewed from the perspective of the TV. Action: The family reacts joyfully to something on screen. Style: Warm family film, soft color grading. Camera Motion: Static POV shot from the TV. Composition: Wide shot capturing the family's expressions. Ambiance: Cozy evening light, gentle glow from the screen.",
            created_at: new Date().toISOString(),
          },
        ];
      }
      res.json({ success: true, prompts });
    } catch (error) {
      console.error("Error getting recent prompts:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get recent prompts" });
    }
  }

  // Refine prompt with multiple LLMs
  static async refinePrompt(req, res) {
    try {
      const { userPrompt, systemPrompt, selectedLLMs } = req.body;
      const userId = req.user.userId;

      if (!userPrompt || !selectedLLMs || selectedLLMs.length === 0) {
        return res.status(400).json({
          success: false,
          error: "User prompt and selected LLMs are required",
        });
      }

      // Quota pre-check: if the user has a per-video limit and none remaining, block refine as well
      try {
        const user = await User.findById(userId);
        const limitVal = parseInt(user?.gen_limit || user?.genLimit || "0", 10);
        if (limitVal > 0) {
          const period = (user?.gen_limit_period || user?.genLimitPeriod || 'day').toLowerCase();
          const windowStart = getUtcNoonWindowStart(period);
          const cntRes = await pool.query(
            `SELECT COALESCE(SUM(jsonb_array_length(generated_videos)), 0) AS used
             FROM video_generations
             WHERE user_id = $1 AND created_at >= $2 AND status = 'completed'`,
            [userId, windowStart]
          );
          const used = parseInt(cntRes.rows[0]?.used || 0, 10);
          const remaining = Math.max(limitVal - used, 0);
          if (remaining <= 0) {
            return res.status(403).json({
              success: false,
              error: 'Generation limit exceeded',
              remaining: 0,
            });
          }
        }
      } catch (e) {
        console.warn('Quota pre-check for refine failed:', e.message);
      }

      // Use the system prompt from the frontend, or fall back to default
      const enhancedSystemPrompt =
        systemPrompt ||
        `You are an expert video prompt engineer specializing in AI video generation. Your task is to enhance and refine user prompts to create better video generation prompts for AI video models like Runway, Pika Labs, and similar services.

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


      const refinedPrompts = {};
      const errors = {};

      for (const llmKey of selectedLLMs) {
        try {
          const model = LLMService.LLMService.getAvailableModels()[llmKey];
          if (!model) {
            errors[llmKey] = `Model ${llmKey} not found`;
            continue;
          }

          const refinedPrompt = await LLMService.callLLM(
            model.id,
            userPrompt,
            enhancedSystemPrompt,
            model.maxTokens
          );

          refinedPrompts[llmKey] = {
            model: model.name,
            provider: model.provider,
            refinedPrompt,
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          console.error(`Error refining prompt with ${llmKey}:`, error);
          errors[llmKey] = error.message;
        }
      }

      // Debug: Log what we're storing
      console.log('Backend Debug - Storing refinedPrompts:', JSON.stringify(refinedPrompts, null, 2));
      console.log('Backend Debug - Storing selectedLLMs:', selectedLLMs);

      // Note: Refined prompts are returned to frontend for immediate use
      // They will be stored in the generation record when video is actually generated

      // Save recent prompt to the recent_prompts table with refined data
      if (userPrompt) {
        try {
          // Get the first successful refined prompt and its LLM model
          let refinedPrompt = null;
          let llmModelName = null;
          
          // Find the first successful refinement
          for (const [llmKey, data] of Object.entries(refinedPrompts)) {
            if (data && data.refinedPrompt) {
              refinedPrompt = data.refinedPrompt;
              llmModelName = data.model;
              break;
            }
          }
          
          // Create or update recent prompt with refined data
          await RecentPrompt.create(userId, userPrompt, refinedPrompt, llmModelName);
          
          console.log('Backend Debug - Saved to recent_prompts:', {
            userPrompt,
            refinedPrompt,
            llmModelName
          });
        } catch (error) {
          console.warn("Failed to save recent prompt:", error.message);
          // Don't fail the refine if recent prompt saving fails
        }
      }

      res.json({
        success: true,
        refinedPrompts,
        errors,
      });
    } catch (error) {
      console.error("Error refining prompt:", error);

      // Check if it's a timeout error and provide retry information
      const isTimeoutError =
        error.message.includes("timeout") ||
        error.message.includes("Connection terminated") ||
        error.message.includes("connection");

      res.status(500).json({
        success: false,
        error: "Failed to refine prompt",
        isTimeoutError,
        retryable: isTimeoutError,
        message: isTimeoutError
          ? "Connection timeout. Please try again."
          : "Failed to refine prompt",
      });
    }
  }

  // Generate video
  static async generateVideo(req, res) {
    let generation = null; // Initialize generation at function level
    try {
      const {
        generationId,
        videoModel,
        selectedPrompts,
        referenceImages = [],
        options = {},
        idempotencyKey = null,
        systemPromptId = null,
        userPrompt = null,
        refinedPrompts = null,
      } = req.body;
      const userId = req.user.userId;
      // Idempotency: if a pending or in-progress generation exists for this user with the same idempotency key, return it
      try {
        if (idempotencyKey) {
          console.log(`Checking idempotency for user ${userId} with key: ${idempotencyKey}`);
          const idemRes = await pool.query(
            `SELECT id, generated_videos, status, created_at
             FROM video_generations
             WHERE user_id = $1 AND idempotency_key = $2
             ORDER BY created_at DESC
             LIMIT 1`,
            [userId, idempotencyKey]
          );
          if (idemRes.rows.length > 0) {
            const row = idemRes.rows[0];
            const isRecent = new Date() - new Date(row.created_at) < 300000; // 5 minutes
            
            // If it's a recent generation (within 5 minutes), return it
            if (isRecent) {
              console.log(`Returning idempotent generation ${row.id} for user ${userId} (created: ${row.created_at})`);
              return res.json({
                success: true,
                generationId: row.id,
                totalVideos: Array.isArray(row.generated_videos) ? row.generated_videos.length : 0,
                generatedVideos: row.generated_videos || [],
                status: row.status,
                idempotent: true
              });
            } else {
              // If it's an old generation, log it but allow new generation
              console.log(`Old idempotent generation found (${row.created_at}), allowing new generation`);
            }
          } else {
            console.log(`No existing generation found for idempotency key: ${idempotencyKey}`);
          }
        }
      } catch (e) {
        console.warn('Idempotency pre-check failed (non-fatal):', e.message);
        // Continue with generation if idempotency check fails
      }

      if (!videoModel || !selectedPrompts) {
        return res.status(400).json({
          success: false,
          error: "Video model and selected prompts are required",
        });
      }

      // Load user and enforce database-level admin
      let user = null;
      let isAdmin = false;
      try {
        const { rows: userRows } = await pool.query('SELECT role, gen_limit FROM users WHERE id=$1', [userId]);
        user = userRows[0] || {};
        isAdmin = user.role === 'admin';
        console.log(`[Security] DB Role for ${userId}: ${user.role} | isAdmin: ${isAdmin}`);
      } catch (e) {
        console.warn("Could not find user in local table, skipping strict admin check.");
      }

      // Check if they have enough credits before generating (Skip for Admin)
      const cost = selectedPrompts.length * 10;
      if (!isAdmin) {
        try {
          const subRes = await pool.query(
            `SELECT plan, custom_credits, usage_count FROM subscriptions WHERE user_id = $1 AND is_active = true LIMIT 1`,
            [userId]
          );
          
          if (subRes.rows.length === 0) {
            console.log(`[Billing Blocked] User ${userId} tried to generate but has no active subscription.`);
            return res.status(403).json({ 
              success: false, 
              error: `No active subscription found. Cannot generate.`,
              remaining: 0 
            });
          }
          
          const sub = subRes.rows[0];
          const isEnterprise = sub.plan === 'enterprise' || sub.plan === 'Enterprise';
          
          // Only block enterprise users if they literally don't have enough custom credits
          if (isEnterprise) {
            const currentCredits = parseInt(sub.custom_credits || '0', 10);
            if (currentCredits < cost) {
              console.log(`[Billing Blocked] Enterprise User ${userId} tried to generate but only has ${currentCredits} credits.`);
              return res.status(403).json({ 
                success: false, 
                error: `Insufficient credits. You need at least ${cost} credits to generate.`,
                remaining: currentCredits 
              });
            }
          }
          
          // Check Generation Limits for Starter/Business
          const genLimit = parseInt(user?.gen_limit || "0", 10);
          if (genLimit > 0) {
            const period = 'day';
            const windowStart = getUtcNoonWindowStart(period);
            const cntRes = await pool.query(
              `SELECT COALESCE(SUM(jsonb_array_length(generated_videos)), 0) AS used
               FROM video_generations
               WHERE user_id = $1 AND created_at >= $2 AND status = 'completed'`,
              [userId, windowStart]
            );
            const used = parseInt(cntRes.rows[0]?.used || 0, 10);
            const requested = Array.isArray(selectedPrompts) && selectedPrompts.length > 0 ? selectedPrompts.length : 1;
            const remaining = Math.max(genLimit - used, 0);
            if (requested > remaining) {
              return res.status(403).json({
                  success: false,
                  error: `Generation limit exceeded. Remaining: ${remaining}`,
                  remaining,
                });
            }
          }
        } catch (e) {
          console.warn("Quota check failed:", e.message);
        }
      }

      // Filter out null/undefined reference images and ensure they are valid URLs or base64 data URLs
      const validReferenceImages = (referenceImages || []).filter((img) => {
        if (!img) return false;
        if (typeof img !== "string") return false;
        const trimmed = img.trim();
        if (trimmed === "") return false;
        if (trimmed === "null") return false;

        // Check if it's a base64 data URL
        if (trimmed.startsWith("data:image/")) {
          return true;
        }

        // Basic URL validation for regular URLs
        try {
          new URL(trimmed);
          return true;
        } catch {
          return false;
        }
      });

      // Check if this is an image-to-video model
      const videoService = videoServiceInstance;
      const modelSupportsImages = videoService.supportsImages(videoModel);

      // Add default prompt for image-to-video if no specific prompt is provided
      let processedPrompts = [...selectedPrompts];
      if (modelSupportsImages && validReferenceImages.length > 0) {
        // Check if the prompt is generic or empty
        const isGenericPrompt = selectedPrompts.some(
          (prompt) =>
            !prompt ||
            prompt.trim() === "" ||
            prompt.toLowerCase().includes("according to image") ||
            prompt.toLowerCase().includes("generate video") ||
            prompt.toLowerCase().includes("create video")
        );

        if (isGenericPrompt) {
          console.log("Using default prompt for image-to-video generation");
          processedPrompts = [
            "Generate a dynamic video based on the provided reference image. Create smooth motion, cinematic camera movements, and bring the image to life with natural animation. Focus on maintaining the visual style, composition, and mood of the original image while adding engaging movement and depth.",
          ];
        }
      }

      console.log("Original reference images:", referenceImages);
      console.log("Valid reference images:", validReferenceImages);
      console.log("Video model:", videoModel);
      console.log("Model supports images:", modelSupportsImages);
      console.log("Processed prompts:", processedPrompts);

      // Handle direct generation (when no refinement has been done)
      if (generationId === "direct") {
        // Create a new generation record for direct video generation with idempotency key
        // Extract model information from refinedPrompts if available
        let selectedLLMs = [];
        let refinedPromptsData = {};
        
        if (refinedPrompts && typeof refinedPrompts === 'object') {
          // Extract model keys and store them as selectedLLMs
          const modelKeys = Object.keys(refinedPrompts).filter(key => key !== 'originalPrompt');
          
          // Get the actual model names from the LLM models configuration
          try {
            const llmModels = LLMService.LLMService.getAvailableModels();
            selectedLLMs = modelKeys.map(key => {
              const model = llmModels[key];
              return model ? model.name : key; 
            });
          } catch (serviceError) {
            const mockModels = {
              "gpt-4o-mini": "GPT-4o Mini",
              "gpt-4o": "GPT-4o",
              "gpt-4.1": "GPT-4.1",
              "claude-3.5-sonnet": "Claude 3.5 Sonnet",
              "claude-3.7-sonnet": "Claude 3.7 Sonnet",
              "claude-opus-4": "Claude Opus 4",
              "gemini-2.0-flash": "Gemini 2.0 Flash",
              "gemini-2.5-flash": "Gemini 2.5 Flash",
              "gemini-2.5-pro": "Gemini 2.5 Pro",
              "deepseek-chat": "DeepSeek Chat",
              "grok-3-beta": "Grok 3 Beta",
              "llama-3.3-70b": "Llama 3.3 70B"
            };
            selectedLLMs = modelKeys.map(key => mockModels[key] || key);
          }
          
          // Store the refined prompts with model information
          refinedPromptsData = refinedPrompts;
          
          console.log('Backend Debug - Storing refined prompts from frontend:', JSON.stringify(refinedPromptsData, null, 2));
          console.log('Backend Debug - Extracted selectedLLMs (model names):', selectedLLMs);
        }

        console.log(`Creating separate video generation records for user ${userId} with base idempotency key: ${idempotencyKey}`);
        console.log(`Selected prompts for this generation:`, selectedPrompts);
        
        // Create separate generation records for each prompt to ensure separate entries in Data Exporter
        const generations = [];
        for (let i = 0; i < selectedPrompts.length; i++) {
          const prompt = selectedPrompts[i];
          const promptIdempotencyKey = `${idempotencyKey}-${i}`; // Make each prompt have a unique idempotency key
          
          const singleGeneration = await VideoGeneration.create({
            userId: userId,
            userPrompt: prompt, // Store the specific prompt for this generation
            originalUserPrompt: userPrompt || "", // Store the original user input from the frontend
            systemPrompt: null,
            videoModel: videoModel,
            selectedLLMs: selectedLLMs,
            referenceImages: validReferenceImages,
            referenceImageUsed: modelSupportsImages && validReferenceImages.length > 0,
            includeReferenceImage: modelSupportsImages && validReferenceImages.length > 0,
            referenceImageModel: videoModel,
            refinedPrompts: refinedPromptsData,
            status: "generating",
            accessLevel: "user",
            idempotencyKey: promptIdempotencyKey, // Store unique idempotency key for each prompt
            systemPromptId: systemPromptId, // Store system prompt ID for tracking
          });
          
          generations.push(singleGeneration);
          console.log(`Created video generation ${singleGeneration.id} for user ${userId} with idempotency key: ${promptIdempotencyKey} for prompt: ${prompt}`);
        }
        
        // Use the first generation as the primary one for backward compatibility
        generation = generations[0];



        // Track system prompt usage if a specific system prompt was used
        if (systemPromptId) {
          try {
            // Track usage for all generations
            for (const gen of generations) {
              await SystemPrompt.trackUsage(systemPromptId, gen.id, userId);
            }
          } catch (error) {
            console.warn("Failed to track system prompt usage:", error.message);
          }
        }

        // Set initial progress for all generations
        for (const gen of generations) {
          await VideoGeneration.updateGeneration(gen.id, {
            progress: 0,
          });
        }
      } else {
        // Get the existing generation record
        generation = await VideoGeneration.findById(generationId);
        if (!generation || generation.user_id !== userId) {
          return res.status(404).json({
            success: false,
            error: "Generation not found",
          });
        }

        // Update the generation status to generating and reset progress
        await VideoGeneration.updateGeneration(generation.id, {
          status: "generating",
          progress: 0,
        });
      }

      // Validate image support
      const maxImages = videoService.getMaxImages(videoModel);

      // Get the model details to check if it's an image model
      const models = VideoService.getAvailableModels();
      const selectedModel = models[videoModel];

      console.log("Model supports images:", modelSupportsImages);
      console.log("Max images supported:", maxImages);
      console.log("Selected model:", selectedModel);

      // Prevent image models from being used for video generation
      if (
        selectedModel &&
        (selectedModel.isImageModel ||
          selectedModel.category === "text-to-image")
      ) {
        return res.status(400).json({
          success: false,
          error: `Model ${videoModel} is an image generation model and cannot be used for video generation. Please select a video generation model.`,
        });
      }

      if (validReferenceImages.length > 0 && !modelSupportsImages) {
        return res.status(400).json({
          success: false,
          error: `Model ${videoModel} does not support reference images`,
        });
      }

      if (validReferenceImages.length > maxImages) {
        return res.status(400).json({
          success: false,
          error: `Model ${videoModel} supports maximum ${maxImages} images`,
        });
      }

      // Check if this is an image-to-video model but no valid images provided
      if (modelSupportsImages && validReferenceImages.length === 0) {
        console.log("Model supports images but no reference images provided");
        console.log("This will be treated as text-to-video generation");
        // Allow text-to-video generation even for models that support images
      }

      // Update generation with video model and status
      await VideoGeneration.update(generation.id, {
        videoModel,
        referenceImages: validReferenceImages,
        // Maintain flags when images exist
        status: "generating",
      });

      // Generate videos for each selected prompt
      const videoGenerations = [];
      for (const promptText of processedPrompts) {
        if (promptText && promptText.trim()) {
          videoGenerations.push({
            videoModel,
            prompt: promptText,
            referenceImages: validReferenceImages,
            options,
          });
        }
      }

      // Generate videos
      console.log(
        "Starting video generation for:",
        videoGenerations.length,
        "videos"
      );
      console.log(
        "Video generations:",
        JSON.stringify(videoGenerations, null, 2)
      );

      // Update progress to 10% when starting
      console.log(
        `Setting initial progress to 10% for generation ${generation.id}`
      );
      await VideoGeneration.updateGeneration(generation.id, {
        progress: 10,
      });

      // Generate videos with progress updates
      console.log(
        `Starting video generation for ${videoGenerations.length} videos`
      );
      
      let results = [];
      let errors = [];
      
      try {
        const generationResult = await videoService.generateMultipleVideosWithProgress(
          videoGenerations,
          generation.id,
          VideoGeneration
        );
        results = generationResult.results || [];
        errors = generationResult.errors || [];
      } catch (generationError) {
        console.error('Video generation service error:', generationError);
        // If generation service fails, mark as failed and return error
        await VideoGeneration.updateGeneration(generation.id, {
          status: "failed",
          progress: 0,
          error: generationError.message,
        });
        
        return res.status(500).json({
          success: false,
          error: "Video generation service failed",
          generationId: generation.id,
          errors: [{ error: generationError.message }]
        });
      }

      // Update progress to 90% when generation is complete
      console.log(`Setting progress to 90% for generation ${generation.id}`);
      await VideoGeneration.updateGeneration(generation.id, {
        progress: 90,
      });

      console.log(
        "Video generation results:",
        JSON.stringify(results, null, 2)
      );
      console.log("Video generation errors:", JSON.stringify(errors, null, 2));

      // If any error occurred, treat the whole batch as failed and do not persist partial videos
      if (Array.isArray(errors) && errors.length > 0) {
        await VideoGeneration.updateGeneration(generation.id, {
          status: "failed",
          progress: 0,
          error: errors.map(e => e && e.error ? e.error : "generation failed").join("; ")
        });
        return res.status(500).json({
          success: false,
          error: "One or more videos failed to generate",
          generationId: generation.id,
          errors
        });
      }

      // Update generation with results - simplified structure
      // Ensure URLs are saved in DigitalOcean Spaces before persisting
      const generatedVideos = await Promise.all(results.map(async (result, index) => {
        // Find the LLM model that was used to refine this specific prompt
        let llmModel = null;
        
        // Try to map each prompt to its corresponding LLM model
        if (generation.refined_prompts && typeof generation.refined_prompts === 'object') {
          // Look for the LLM model that generated this specific refined prompt
          const currentPrompt = processedPrompts[index];
          for (const [llmKey, llmData] of Object.entries(generation.refined_prompts)) {
            if (llmKey !== 'originalPrompt' && llmData && llmData.refinedPrompt === currentPrompt) {
              // Found the LLM that generated this prompt, get its display name
              try {
                const llmModels = LLMService.LLMService.getAvailableModels();
                const model = llmModels[llmKey];
                llmModel = model ? model.name : llmKey;
              } catch (serviceError) {
                // Fallback to mock data if service fails
                const mockModels = {
                  "gpt-4o-mini": "GPT-4o Mini",
                  "gpt-4o": "GPT-4o",
                  "gpt-4.1": "GPT-4.1",
                  "claude-3.5-sonnet": "Claude 3.5 Sonnet",
                  "claude-3.7-sonnet": "Claude 3.7 Sonnet",
                  "claude-opus-4": "Claude Opus 4",
                  "gemini-2.0-flash": "Gemini 2.0 Flash",
                  "gemini-2.5-flash": "Gemini 2.5 Flash",
                  "gemini-2.5-pro": "Gemini 2.5 Pro",
                  "deepseek-chat": "DeepSeek Chat",
                  "grok-3-beta": "Grok 3 Beta",
                  "llama-3.3-70b": "Llama 3.3 70B"
                };
                llmModel = mockModels[llmKey] || llmKey;
              }
              break;
            }
          }
        }
        
        // Fallback: if we couldn't find a specific LLM, use the first one from selected_llms
        if (!llmModel && generation.selected_llms && generation.selected_llms.length > 0) {
          llmModel = generation.selected_llms[0];
        }
        
        let finalUrl = result.result.videoUrl;
        try {
          console.log('[Spaces] Ensuring Spaces URL for controller result:', finalUrl);
          // Build desired key structure: videos/{userId}/{genId}/video_{idx}_{timestamp}.mp4
          const ts = Date.now();
          const key = `videos/${userId}/${generation.id}/video_${index}_${ts}.mp4`;
          const uploaded = await spacesService.uploadFromUrlToSpaces(finalUrl, key, { force: true });
          if (uploaded && uploaded.url) {
            console.log('[Spaces] Spaces URL for controller result:', uploaded.url);
            finalUrl = uploaded.url;
          }
        } catch (_) {}

        return {
          videoUrl: finalUrl,
          videoId: result.result.videoId,
          status: result.result.status,
          promptIndex: index,
          userPrompt: generation.user_prompt, // Original user input from VideoTab
          refinedPrompt: processedPrompts[index] || generation.user_prompt, // The prompt actually used for generation
          llm_model: llmModel, // Add the LLM model that was used to refine this prompt
          metadata: result.result.metadata
        };
      }));

      await VideoGeneration.updateGeneration(generation.id, {
        generatedVideos,
        status: "completed",
        progress: 100,
      });

      // =================================================================
      // 💳 NEXTGEN CREDIT DEDUCTION & LEDGER LOGGING (SUBSCRIPTIONS TABLE)
      // =================================================================
      if (generatedVideos.length > 0 && !isAdmin) {
        try {
          const cost = generatedVideos.length * 10; // 10 credits per video
          
          console.log(`[Billing] Connecting to subscriptions table for user ${userId}...`);
          const subRes = await pool.query(
            `SELECT id, plan, custom_credits, usage_count FROM subscriptions WHERE user_id = $1 AND is_active = true LIMIT 1`,
            [userId]
          );
          
          if (subRes.rows.length > 0) {
            const sub = subRes.rows[0];
            const isEnterprise = sub.plan === 'enterprise' || sub.plan === 'Enterprise';
            
            if (isEnterprise) {
              // Enterprise: deduct from custom_credits
              const currentBalance = parseInt(sub.custom_credits || 0, 10);
              const newBalance = Math.max(0, currentBalance - cost);
              await pool.query(
                `UPDATE subscriptions SET custom_credits = $1 WHERE id = $2`,
                [newBalance, sub.id]
              );
              console.log(`[Billing] Enterprise Plan: Deducted ${cost}. New balance: ${newBalance}`);
            } else {
              // Starter/Business: increase usage_count
              await pool.query(
                `UPDATE subscriptions SET usage_count = COALESCE(usage_count, 0) + $1 WHERE id = $2 RETURNING usage_count`,
                [cost, sub.id]
              );
              console.log(`[Billing] Standard Plan: Added ${cost} to usage_count.`);
            }

            // Write official transaction to the Ledger
            await pool.query(
              `INSERT INTO credit_ledgers (id, user_id, operation_type, amount, reason) 
               VALUES (gen_random_uuid(), $1, 'SUBTRACT', $2, 'Generated AI Video(s)')`,
              [userId, cost]
            );
          } else {
            console.log(`[Billing Warning] Could not find active subscription to bill against.`);
          }
        } catch (billingErr) {
          console.error("[Billing Error] Video deduction failed:", billingErr.message);
        }
      } else if (isAdmin) {
        console.log("[Billing] Skipped deduction because user is an Admin in the database.");
      }
      // =================================================================

      // Increment system prompt trial count by number of videos and record usage rows per video
      if (generation.system_prompt_id && generatedVideos.length > 0) {
        try {
          // Increment counters by produced videos
          await SystemPrompt.incrementTrialCount(generation.system_prompt_id, generatedVideos.length);
          // Record usage once per produced video to drive usage_percentage via triggers
          for (let i = 0; i < generatedVideos.length; i++) {
            try {
              await SystemPrompt.trackUsage(generation.system_prompt_id, generation.id, userId);
            } catch (innerErr) {
              console.warn('Failed to insert usage row:', innerErr.message);
            }
          }
          console.log(`Incremented trial count by ${generatedVideos.length} for system prompt ${generation.system_prompt_id}`);
        } catch (error) {
          console.warn("Failed to increment system prompt trial count:", error.message);
        }
      }

      // Optionally return remaining quota after this generation
      let remaining = undefined;
      try {
        const limitVal = parseInt(user?.gen_limit || user?.genLimit || "0", 10);
        if (limitVal > 0) {
          const period = (user?.gen_limit_period || user?.genLimitPeriod || 'day').toLowerCase();
          const windowStart2 = getUtcNoonWindowStart(period);
          const cntRes2 = await pool.query(
            `SELECT COALESCE(SUM(jsonb_array_length(generated_videos)), 0) AS used
             FROM video_generations
             WHERE user_id = $1 AND created_at >= $2 AND status = 'completed'`,
            [userId, windowStart2]
          );
          const used2 = parseInt(cntRes2.rows[0]?.used || 0, 10);
          remaining = Math.max(limitVal - used2, 0);
        }
      } catch (_) {}

      res.json({
        success: true,
        generationId: generation.id,
        generatedVideos,
        errors,
        totalVideos: videoGenerations.length,
        remaining,
      });
    } catch (error) {
      console.error("Error generating video:", error);

      // Update generation status to failed if we have a generation record
      if (generation && generation.id) {
        await VideoGeneration.updateGeneration(generation.id, {
          status: "failed",
          progress: 0,
          error: error.message,
        });
      }

      res
        .status(500)
        .json({ success: false, error: "Failed to generate video" });
    }
  }

  // Get user's video generations
  static async getUserGenerations(req, res) {
    try {
      const userId = req.user.userId;
      
      // Handle limit parameter - it might be an object or string
      let limit = 1000; // default
      if (req.query.limit) {
        if (typeof req.query.limit === 'string') {
          limit = parseInt(req.query.limit) || 1000;
        } else if (typeof req.query.limit === 'object') {
          // If it's an object, try to extract a number or use default
          limit = 1000;
        }
      }
      
      const offset = parseInt(req.query.offset) || 0;
      const generations = await VideoGeneration.findByUserId(userId, limit, offset);
      let processedGenerations = (generations || []).map((gen) => {
        const generatedVideos = Array.isArray(gen.generated_videos) ? gen.generated_videos : [];
        const finalRefined = gen.refined_prompts && typeof gen.refined_prompts === 'object' ? gen.refined_prompts : {};

        const videosWithLlm = generatedVideos.map((v, idx) => {
          // Use the llm_model that was already set during video generation
          // This is more reliable than trying to extract it from refined_prompts
          return { ...v, llm_model: v.llm_model || null };
        });

        // Debug: Log the processed video data
        if (videosWithLlm.length > 0) {
          console.log('Backend Debug - First video llm_model:', videosWithLlm[0]?.llm_model);
        }

        return {
          ...gen,
          user_prompt: gen.user_prompt || '',
          refined_prompts:gen.refined_prompts,
          generated_videos: videosWithLlm,
          selected_llms: Array.isArray(gen.selected_llms) ? gen.selected_llms : gen.selected_llms,
          refined_prompts: finalRefined,
        };
      });
      
      // Ensure Spaces URLs for review: upload any non-Spaces video URLs on-the-fly
      try {
        const endpointHost = (process.env.DO_SPACES_PUBLIC_HOST || process.env.DO_SPACES_ENDPOINT || '').toLowerCase().replace(/^https?:\/\//, '');
        const isSpacesUrl = (url) => {
          try { return endpointHost && new URL(url).hostname.toLowerCase().includes(endpointHost); } catch (_) { return false; }
        };
        
        const updatedGenerations = await Promise.all((processedGenerations || []).map(async (gen) => {
          if (!Array.isArray(gen.generated_videos) || gen.generated_videos.length === 0) return gen;
          let changed = false;
          const updatedVideos = await Promise.all(gen.generated_videos.map(async (v, idx) => {
            if (!v || !v.videoUrl || isSpacesUrl(v.videoUrl)) return v;
            try {
              const uploaded = await spacesService.uploadFromUrlToSpaces(
                v.videoUrl,
                `videos/${new Date().toISOString().slice(0,10)}/review-${gen.id}-${idx}.mp4`
              );
              if (uploaded && uploaded.url) {
                changed = true;
                return { ...v, videoUrl: uploaded.url };
              }
            } catch (_) {}
            return v;
          }));
          if (changed) {
            try { await VideoGeneration.updateGeneration(gen.id, { generatedVideos: updatedVideos }); } catch (_) {}
            return { ...gen, generated_videos: updatedVideos };
          }
          return gen;
        }));
        processedGenerations = updatedGenerations;
      } catch (e) {
        console.warn('Spaces normalization in getUserGenerations failed:', e.message);
      }
      
      res.json({ 
        success: true, 
        generations: processedGenerations, 
        
        pagination: { 
          limit, 
          offset, 
          hasMore: generations.length === limit, 
          nextOffset: offset + generations.length 
        } 
      });
    } catch (error) {
      console.error("Error getting user generations:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get generations" });
    }
  }

  // Get specific generation
  static async getGeneration(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      const generation = await VideoGeneration.findById(id);
      if (!generation || generation.user_id !== userId) {
        return res.status(404).json({
          success: false,
          error: "Generation not found",
        });
      }

      res.json({ success: true, generation });
    } catch (error) {
      console.error("Error getting generation:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to get generation" });
    }
  }

  // Track system prompt usage
  static async trackSystemPromptUsage(req, res) {
    try {
      const { systemPromptId } = req.params;
      const { videoGenerationId } = req.body;
      const userId = req.user.userId;

      if (!systemPromptId || !videoGenerationId) {
        return res.status(400).json({
          success: false,
          error: "System prompt ID and video generation ID are required",
        });
      }

      // Track the usage
      await SystemPrompt.trackUsage(systemPromptId, videoGenerationId, userId);

      res.json({ success: true, message: "System prompt usage tracked" });
    } catch (error) {
      console.error("Error tracking system prompt usage:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to track system prompt usage" });
    }
  }

  // Update generation (comments, tags, etc.)
  static async updateGeneration(req, res) {
    try {
      const { id } = req.params;
      const { comments, tags, rating, videoIndex, detailedRatings } = req.body;
      const userId = req.user.userId;
      
      console.log(`[Backend] Update generation ${id}:`, {
        rating,
        videoIndex,
        comments,
        tags,
        detailedRatings,
        videoIndexType: typeof videoIndex,
        videoIndexValue: videoIndex
      });

      const generation = await VideoGeneration.findById(id);
      if (!generation || generation.user_id !== userId) {
        return res.status(404).json({
          success: false,
          error: "Generation not found",
        });
      }
      
      // Handle per-video data: store rating, comments, and tags in the specific video object
      let updatedGeneratedVideos = generation.generated_videos;
      console.log(`[Backend] Original generated_videos:`, JSON.stringify(updatedGeneratedVideos, null, 2));
      console.log(`[Backend] Original generated_videos length:`, updatedGeneratedVideos ? updatedGeneratedVideos.length : 'null/undefined');
      console.log(`[Backend] Original generated_videos type:`, typeof updatedGeneratedVideos);
      
      if (videoIndex !== undefined && Array.isArray(updatedGeneratedVideos)) {
        console.log(`[Backend] Updating video at index ${videoIndex} with rating: ${rating}, comments: ${comments}, tags: ${JSON.stringify(tags)}`);
        updatedGeneratedVideos = updatedGeneratedVideos.map((video, index) => {
          console.log(`[Backend] Processing video ${index}, looking for videoIndex ${videoIndex}`);
          if (index === videoIndex) {
            console.log(`[Backend] Found matching video at index ${index}, updating...`);
            const updatedVideo = { ...video };
            
            // Update rating if provided
            if (rating !== undefined) {
              updatedVideo.rating = rating;
              console.log(`[Backend] Updated rating to: ${rating}`);
            }
            
            // Update comments if provided
            if (comments !== undefined) {
              updatedVideo.comments = comments;
              updatedVideo.detailed_comment = comments; // Also store in detailed_comment for compatibility
              console.log(`[Backend] Updated comments to: ${comments}`);
            }
            
            // Update tags if provided
            if (tags !== undefined) {
              // Store tags as array for simple access
              updatedVideo.tags = Array.isArray(tags) ? tags : (tags ? [tags] : []);
              console.log(`[Backend] Updated tags to:`, updatedVideo.tags);
            }
            
            // Update detailed ratings if provided (structured tags for admin panel)
            if (detailedRatings !== undefined && detailedRatings !== null) {
              updatedVideo.detailed_ratings = detailedRatings;
              console.log(`[Backend] Storing detailedRatings for video ${index}:`, detailedRatings);
            }
            
            console.log(`[Backend] Updated video ${index}:`, updatedVideo);
            return updatedVideo;
          }
          return video;
        });
        console.log(`[Backend] Final updated generated_videos:`, JSON.stringify(updatedGeneratedVideos, null, 2));
      } else {
        console.log(`[Backend] Skipping per-video update. videoIndex: ${videoIndex}, isArray: ${Array.isArray(updatedGeneratedVideos)}`);
      }

      let finalTags = tags;
      try {
        // If tags is an array, convert to object format for consistency
        if (Array.isArray(tags)) {
          finalTags = {};
          tags.forEach((tag, index) => {
            finalTags[`tag_${index}`] = tag;
          });
        }
        
        // DEPRECATED: Don't add rating to generation-level tags anymore
        // Ratings are now stored per-video in generated_videos array
        
        console.log('Final tags to be saved:', finalTags);
        console.log('Updated generated_videos with per-video ratings:', updatedGeneratedVideos);
      } catch (error) {
        console.error('Error processing tags:', error);
        finalTags = tags || {};
      }

      const updateData = {
        comments,
        tags: finalTags,
      };
      
      // Include updated generated_videos if we modified any per-video data
      if (videoIndex !== undefined) {
        updateData.generatedVideos = updatedGeneratedVideos; // Use camelCase for the model method
        console.log(`[Backend] Saving generatedVideos to database:`, JSON.stringify(updatedGeneratedVideos, null, 2));
      }

      const updatedGeneration = await VideoGeneration.updateGeneration(id, updateData);

      // Track system prompt rating when video is rated
      if (rating && generation.system_prompt_id) {
        try {
          // Convert UI rating value (emoji/label) → normalized system prompt rating (1/2/3)
          // Accepted inputs: 'good'|'neutral'|'bad' OR 'happy'|'neutral'|'sad' OR emojis '😊'|'😐'|'☹️'
          // System prompt rating: 1 = positive, 2 = neutral, 3 = negative
          let systemPromptRating;
          const normalized = String(rating).toLowerCase().trim();
          if (normalized === 'good' || normalized === 'happy' || rating === '😊') {
            systemPromptRating = 1;
          } else if (normalized === 'neutral' || rating === '😐') {
            systemPromptRating = 2;
          } else if (normalized === 'bad' || normalized === 'sad' || rating === '☹️' || rating === '😞') {
            systemPromptRating = 3;
          }

          if (systemPromptRating) {
            let statsUpdated = false;
            // Primary path: write to ratings table (if migration exists)
            try {
              await SystemPrompt.addRating(
                generation.system_prompt_id,
                userId,
                systemPromptRating,
                `Auto-rated from video generation ${id}`
              );
              // Attempt to refresh stats via DB function/trigger (if available)
              try {
                await pool.query('SELECT update_system_prompt_stats($1)', [generation.system_prompt_id]);
                statsUpdated = true;
              } catch (_) {
                // Ignore if function not present
              }
            } catch (err) {
              console.warn('Ratings table path failed; attempting direct counters:', err.message);
            }

            // Fallback path: update counters directly on system_prompts and compute Wilson in JS
            if (!statsUpdated) {
              try {
                // Increment appropriate counter
                const column = systemPromptRating === 1
                  ? 'positive_ratings'
                  : systemPromptRating === 2
                  ? 'neutral_ratings'
                  : 'negative_ratings';
                await pool.query(`UPDATE system_prompts SET ${column} = ${column} + 1 WHERE id = $1`, [generation.system_prompt_id]);

                // Fetch updated counts
                const { rows } = await pool.query(
                  'SELECT positive_ratings, neutral_ratings, negative_ratings, total_uses FROM system_prompts WHERE id = $1',
                  [generation.system_prompt_id]
                );
                if (rows && rows[0]) {
                  const pos = Number(rows[0].positive_ratings || 0);
                  const neu = Number(rows[0].neutral_ratings || 0);
                  const neg = Number(rows[0].negative_ratings || 0);
                  const n = pos + neu + neg;
                  let wilson = 0;
                  if (n > 0) {
                    const weightedPos = pos * 1 + neu * 0.5; // 😊=1, 😐=0.5, ☹️=0
                    const pHat = weightedPos / n; // raw proportion approach
                    const z = 1.96;
                    const denom = 1 + (z * z) / n;
                    const num = pHat + (z * z) / (2 * n) - z * Math.sqrt((pHat * (1 - pHat) + (z * z) / (4 * n)) / n);
                    wilson = Math.max(0, Math.min(1, num / denom));
                  }
                  await pool.query(
                    'UPDATE system_prompts SET wilson_lower_bound = $2 WHERE id = $1',
                    [generation.system_prompt_id, wilson]
                  );
                }
              } catch (fallbackErr) {
                console.warn('Failed to update counters/wilson fallback:', fallbackErr.message);
              }
            }

            console.log(`Auto-rated system prompt ${generation.system_prompt_id} with rating ${systemPromptRating} based on video rating ${rating}`);
          }
        } catch (error) {
          console.warn("Failed to auto-rate system prompt:", error.message);
        }
      }

      if (comments && comments.trim()) {
        try {
          const generation = await VideoGeneration.findById(id);
          if (generation && generation.system_prompt_id) {
            await SystemPrompt.incrementCommentCount(generation.system_prompt_id);
          }
        } catch (error) {
          console.warn("Failed to track comment for system prompt:", error.message);
        }
      }

      res.json({ success: true, generation: updatedGeneration });
    } catch (error) {
      console.error("Error updating generation:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to update generation" });
    }
  }

  // Delete generation
  static async deleteGeneration(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      const generation = await VideoGeneration.findById(id);
      if (!generation || generation.user_id !== userId) {
        return res.status(404).json({
          success: false,
          error: "Generation not found",
        });
      }

      await VideoGeneration.delete(id);
      res.json({ success: true, message: "Generation deleted successfully" });
    } catch (error) {
      console.error("Error deleting generation:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to delete generation" });
    }
  }

  // Clear recent prompts
  static async clearRecentPrompts(req, res) {
    try {
      const userId = req.user.userId;

      // Clear recent prompts for the user
      await RecentPrompt.clearByUserId(userId);

      res.json({ success: true, message: "Recent prompts cleared" });
    } catch (error) {
      console.error("Error clearing recent prompts:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to clear recent prompts" });
    }
  }

  // Delete a single recent prompt
  static async deleteRecentPrompt(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      if (!id) {
        return res.status(400).json({
          success: false,
          error: "Missing prompt ID"
        });
      }

      const deletedPrompt = await RecentPrompt.deleteById(id, userId);
      
      if (!deletedPrompt) {
        return res.status(404).json({
          success: false,
          error: "Recent prompt not found"
        });
      }

      res.json({ success: true, message: "Recent prompt deleted" });
    } catch (error) {
      console.error("Error deleting recent prompt:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to delete recent prompt" });
    }
  }

  // Generate prompt from image
  static async generateImagePrompt(req, res) {
    try {
      const { imageUrl } = req.body;
      const userId = req.user.userId;

      console.log("Generating image prompt for:", imageUrl);

      if (!imageUrl) {
        return res.status(400).json({
          success: false,
          error: "Image URL is required",
        });
      }

      // Use GPT-4o to analyze the image and generate a video prompt
      const systemPrompt = `You are an expert video prompt engineer. Analyze the provided image and create a detailed video generation prompt that describes how to create a video based on this image.

Your task is to:
1. Describe what you see in the image
2. Suggest how to animate or expand this scene into a video
3. Include cinematic details, camera movements, and visual elements
4. Create a compelling video description that AI video generation models can interpret

Guidelines:
- Be descriptive and specific about visual elements
- Suggest camera movements (pan, zoom, tracking shots, etc.)
- Include lighting and mood details
- Specify visual style and atmosphere
- Keep the prompt under 300 words
- Focus on creating an engaging video scene

Return only the generated prompt text, no additional formatting or explanations.`;

      const userPrompt = `Please analyze this image and create a video generation prompt: ${imageUrl}`;

      console.log("Calling LLM service with system prompt and user prompt");

      // Use the LLM service to generate the prompt
      const generatedPrompt = await LLMService.callLLM(
        "openai/gpt-4o",
        userPrompt,
        systemPrompt,
        500
      );

      console.log("Generated prompt:", generatedPrompt);

      if (generatedPrompt) {
        res.json({
          success: true,
          prompt: generatedPrompt.trim(),
        });
      } else {
        // Fallback to a generic prompt
        res.json({
          success: true,
          prompt: `Create a dynamic video based on this image. The scene shows visual elements that could be animated or expanded into a compelling video sequence. Consider the composition, lighting, and potential movement that could bring this image to life with cinematic camera work and smooth transitions.`,
        });
      }
    } catch (error) {
      console.error("Error generating image prompt:", error);
      // Return a fallback prompt on error
      res.json({
        success: true,
        prompt: `Create a video based on this image. The image shows a scene that could be animated or expanded into a dynamic video sequence. Consider the visual elements, composition, and potential movement that could bring this image to life.`,
      });
    }
  }

  // Test fal.ai connection
  static async testFalConnection(req, res) {
    try {
      const videoService = videoServiceInstance;
      const testResult = await videoService.testFalConnection();
      res.json(testResult);
    } catch (error) {
      console.error("Error testing fal.ai connection:", error);
      res.status(500).json({
        success: false,
        error: "Failed to test fal.ai connection",
        details: error.message,
      });
    }
  }

  // Download video
  static async downloadVideo(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      const generation = await VideoGeneration.findById(id);
      if (!generation || generation.user_id !== userId) {
        return res.status(404).json({
          success: false,
          error: "Generation not found",
        });
      }

      // For now, return a mock download URL
      // In a real implementation, this would generate a signed URL for the video file
      const downloadUrl =
        generation.video_url || `https://example.com/videos/${id}.mp4`;

      res.json({
        success: true,
        downloadUrl,
        filename: `video-${id}.mp4`,
      });
    } catch (error) {
      console.error("Error downloading video:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to download video" });
    }
  }
}

module.exports = VideoController;