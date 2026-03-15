const FalAIService = require('../services/falAIService');
const ImageDescriptionService = require('../services/imageDescriptionService');
const Prompt = require('../models/Prompt');
const { pool } = require('../config/database');

// Compute UTC noon-aligned window start for quota periods
function getUtcNoonWindowStart(period) {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const date = now.getUTCDate();

  let windowStart = new Date(Date.UTC(year, month, date, 12, 0, 0, 0));

  if ((period || '').toLowerCase() === 'week') {
    const day = now.getUTCDay();
    const daysSinceMonday = (day + 6) % 7;
    const mondayDate = new Date(Date.UTC(year, month, date - daysSinceMonday, 12, 0, 0, 0));
    windowStart = mondayDate;
    if (now < windowStart) {
      windowStart = new Date(windowStart.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    return windowStart.toISOString();
  }

  if (now < windowStart) {
    windowStart = new Date(windowStart.getTime() - 24 * 60 * 60 * 1000);
  }
  return windowStart.toISOString();
}

class ImageController {
  static async getModels(req, res) {
    try {
      const models = FalAIService.getAvailableModels();
      const connectionTest = await FalAIService.testConnection();
      res.json({ success: true, models, connectionStatus: connectionTest });
    } catch (error) {
      console.error('Error getting models:', error);
      res.status(500).json({ success: false, error: 'Failed to get available models' });
    }
  }

  static async generateImage(req, res) {
    try {
      const { prompt, model, settings = {}, generateMultiple = false, count = 1, referenceImage = null, selectedModels = null } = req.body;
      const userId = req.user.userId;
      
      console.log('User authentication debug:', { userId, hasUserId: !!req.user.userId });

      if (!userId) return res.status(401).json({ success: false, error: 'User ID not found' });
      if (!prompt || !model) return res.status(400).json({ success: false, error: 'Prompt and model required' });

      // Calculate cost upfront
      const generatedCount = (generateMultiple && count > 1) ? count : 1;
      const cost = generatedCount * 10; // 10 credits per image

      // =================================================================
      // 🛡️ ADMIN & DATABASE ROLE CHECK
      // =================================================================
      let isAdmin = false; 
      try {
        // REMOVED 'credits' from this query to match your actual database schema!
        const { rows: userRows } = await pool.query('SELECT gen_limit, role FROM users WHERE id=$1', [userId]);
        const userRow = userRows[0] || {};
        
        isAdmin = userRow.role === 'admin'; 
        console.log(`[Security] DB Role for ${userId}: ${userRow.role} | isAdmin: ${isAdmin}`);

        if (!isAdmin) {
          const genLimit = parseInt(userRow.gen_limit || '0', 10);
          if (genLimit > 0) {
            const period = 'day';
            const windowStart = getUtcNoonWindowStart(period);
            const usedVidRes = await pool.query(
              `SELECT COALESCE(SUM(jsonb_array_length(generated_videos)), 0) AS used FROM video_generations WHERE user_id = $1 AND created_at >= $2 AND status = 'completed'`,
              [userId, windowStart]
            );
            const usedVideos = parseInt(usedVidRes.rows[0]?.used || 0, 10);
            if (Math.max(genLimit - usedVideos, 0) <= 0) {
              return res.status(403).json({ success: false, error: 'Generation limit exceeded', remaining: 0 });
            }
          }
        }
      } catch (e) {
        console.warn('Security check failed:', e.message);
      }
      // =================================================================

      // Create prompt record
      const promptData = {
        user_id: userId, type: 'image', content: prompt, model,
        settings: { ...settings, referenceImage: !!referenceImage, selectedModels },
        status: 'processing'
      };
      const promptRecord = await Prompt.create(promptData);

      // Generate image
      let result;
      if (generateMultiple && count > 1) {
        result = await FalAIService.generateMultipleImages(prompt, model, count, settings);
      } else {
        result = await FalAIService.generateImage(prompt, model, settings);
      }

      if (result.success) {
        const resultsData = {
          promptId: promptRecord.id, userId, prompt, model, selectedModels,
          referenceImage: !!referenceImage, imageUrl: result.imageUrl,
          metadata: result.metadata || {}, settings, status: 'completed', generatedAt: new Date()
        };

        await ImageController.saveGenerationResult(resultsData);
        await Prompt.update(promptRecord.id, { status: 'completed', result_url: result.imageUrl });

        // =================================================================
        // 💳 NEXTGEN CREDIT DEDUCTION & LEDGER LOGGING (SUBSCRIPTIONS TABLE)
        // =================================================================
        if (!isAdmin) { 
          try {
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
                 VALUES (gen_random_uuid(), $1, 'SUBTRACT', $2, 'Generated AI Image(s)')`,
                [userId, cost]
              );
            } else {
              console.log(`[Billing Warning] Could not find active subscription to bill against.`);
            }
          } catch (billingErr) {
            console.error("[Billing Error] Image deduction failed:", billingErr.message);
          }
        } else {
           console.log("[Billing] Skipped deduction because user is an Admin in the database.");
        }
        // =================================================================

        res.json({ success: true, promptId: promptRecord.id, results: result });
      } else {
        await Prompt.update(promptRecord.id, { status: 'failed' });
        res.status(400).json({ success: false, error: result.error || 'Image generation failed' });
      }
    } catch (error) {
      console.error('Image generation error:', error);
      res.status(500).json({ success: false, error: 'Failed to generate image' });
    }
  }

  static async describeImage(req, res) {
    try {
      const { imageData } = req.body;
      const userId = req.user.userId;
      if (!imageData) return res.status(400).json({ success: false, error: 'Image data is required' });
      const description = await ImageDescriptionService.describeImage(imageData);
      if (description.success) {
        const promptData = { userId, user_id: userId, type: 'image', content: description.description, model: 'uploaded-reference', settings: {}, status: 'completed', result_url: imageData };
        const promptRecord = await Prompt.create(promptData);
        res.json({ success: true, description: description.description, promptId: promptRecord.id });
      } else {
        res.status(400).json({ success: false, error: description.error || 'Failed to describe image' });
      }
    } catch (error) {
      console.error('Image description error:', error);
      res.status(500).json({ success: false, error: 'Failed to describe image' });
    }
  }

  static async enhancePromptWithImage(req, res) {
    try {
      const { prompt, imageData } = req.body;
      if (!prompt || !imageData) return res.status(400).json({ success: false, error: 'Prompt and image data required' });
      const enhanced = await ImageDescriptionService.enhancePromptWithImage(prompt, imageData);
      if (enhanced.success) {
        res.json({ success: true, enhancedPrompt: enhanced.enhancedPrompt });
      } else {
        res.status(400).json({ success: false, error: enhanced.error || 'Failed to enhance prompt' });
      }
    } catch (error) {
      console.error('Prompt enhancement error:', error);
      res.status(500).json({ success: false, error: 'Failed to enhance prompt' });
    }
  }

  static async analyzeImageStyle(req, res) {
    try {
      const { imageData } = req.body;
      if (!imageData) return res.status(400).json({ success: false, error: 'Image data required' });
      const analysis = await ImageDescriptionService.analyzeImageStyle(imageData);
      if (analysis.success) {
        res.json({ success: true, analysis: analysis.analysis });
      } else {
        res.status(400).json({ success: false, error: analysis.error || 'Failed to analyze style' });
      }
    } catch (error) {
      console.error('Style analysis error:', error);
      res.status(500).json({ success: false, error: 'Failed to analyze image style' });
    }
  }

  static async getHistory(req, res) {
    try {
      const userId = req.user.userId;
      const { page = 1, limit = 20, type = 'image' } = req.query;
      const prompts = await Prompt.findByUserId(userId, type, page, limit);
      const detailedHistory = await Promise.all(prompts.map(async (prompt) => {
        const generations = await ImageController.getGenerationsByPromptId(prompt.id);
        return { ...prompt, generations };
      }));
      res.json({ success: true, prompts: detailedHistory });
    } catch (error) {
      console.error('Error getting history:', error);
      res.status(500).json({ success: false, error: 'Failed to get history' });
    }
  }

  static async getPrompt(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;
      const prompt = await Prompt.findById(id);
      if (!prompt || prompt.user_id !== userId) return res.status(404).json({ success: false, error: 'Prompt not found' });
      res.json({ success: true, prompt });
    } catch (error) {
      console.error('Error getting prompt:', error);
      res.status(500).json({ success: false, error: 'Failed to get prompt' });
    }
  }

  static async deletePrompt(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;
      const prompt = await Prompt.findById(id);
      if (!prompt || prompt.user_id !== userId) return res.status(404).json({ success: false, error: 'Prompt not found' });
      await Prompt.delete(id);
      res.json({ success: true, message: 'Prompt deleted' });
    } catch (error) {
      console.error('Error deleting prompt:', error);
      res.status(500).json({ success: false, error: 'Failed to delete prompt' });
    }
  }

  static async regenerateImage(req, res) {
    try {
      const { id } = req.params;
      const { settings = {} } = req.body;
      const userId = req.user.userId;
      const originalPrompt = await Prompt.findById(id);
      if (!originalPrompt || originalPrompt.user_id !== userId) return res.status(404).json({ success: false, error: 'Prompt not found' });
      
      const result = await FalAIService.generateImage(originalPrompt.content, originalPrompt.model, settings);
      if (result.success) {
        const newPromptData = { user_id: userId, type: 'image', content: originalPrompt.content, model: originalPrompt.model, settings, status: 'completed', result_url: result.imageUrl };
        const newPromptRecord = await Prompt.create(newPromptData);
        res.json({ success: true, promptId: newPromptRecord.id, result });
      } else {
        res.status(400).json({ success: false, error: result.error || 'Regeneration failed' });
      }
    } catch (error) {
      console.error('Regeneration error:', error);
      res.status(500).json({ success: false, error: 'Failed to regenerate' });
    }
  }

  static async saveGenerationResult(resultsData) {
    try {
      const { promptId, userId, prompt, model, selectedModels, referenceImage, imageUrl, metadata, settings, status, generatedAt } = resultsData;
      const query = `
        INSERT INTO image_generations (prompt_id, user_id, prompt, model, selected_models, reference_image, image_url, metadata, settings, status, generated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *
      `;
      const values = [promptId, userId, prompt, model, selectedModels ? JSON.stringify(selectedModels) : null, referenceImage, imageUrl, metadata ? JSON.stringify(metadata) : null, JSON.stringify(settings), status, generatedAt];
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error saving generation result:', error);
      return null;
    }
  }

  static async getGenerationsByPromptId(promptId) {
    try {
      const result = await pool.query(`SELECT * FROM image_generations WHERE prompt_id = $1 ORDER BY created_at DESC`, [promptId]);
      return result.rows;
    } catch (error) {
      console.error('Error getting generations:', error);
      return [];
    }
  }

  static async serveImage(req, res) {
    res.status(404).json({ success: false, error: 'Not implemented' });
  }

  static async uploadImage(req, res) {
    try {
      if (!req.file) return res.status(400).json({ success: false, error: 'No image file' });
      const base64Data = req.file.buffer.toString('base64');
      const dataUrl = `data:${req.file.mimetype};base64,${base64Data}`;
      const imageId = Date.now().toString() + '_' + Math.random().toString(36).substr(2, 9);
      res.json({ success: true, url: dataUrl, publicUrl: dataUrl, id: imageId, filename: req.file.originalname, size: req.file.size, mimeType: req.file.mimetype });
    } catch (error) {
      console.error('Error uploading image:', error);
      res.status(500).json({ success: false, error: 'Failed to upload' });
    }
  }
}

module.exports = ImageController;