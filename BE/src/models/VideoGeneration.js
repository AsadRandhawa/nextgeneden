const { pool } = require('../config/database');

// 🔥 THE ULTIMATE AUTO-HEAL SCRIPT 🔥
const AUTO_HEAL_SCRIPT = `
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS access_level VARCHAR(50) DEFAULT 'user';
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS system_prompt TEXT;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS original_user_prompt TEXT;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS reference_image_used BOOLEAN DEFAULT false;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS include_reference_image BOOLEAN DEFAULT false;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS reference_image_model VARCHAR(255);
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255);
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS comments TEXT;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS tags JSONB;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS flagged BOOLEAN DEFAULT false;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS error TEXT;
  ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS generated_videos JSONB;
`;

class VideoGeneration {
  static async create(data) {
    const userId = data.userId || data.user_id;

    const { 
      userPrompt, originalUserPrompt, videoModel, selectedLLMs, 
      referenceImages, referenceImageUsed, includeReferenceImage, 
      referenceImageModel, refinedPrompts, status = 'generating',
      accessLevel, idempotencyKey = null, systemPromptId = null, systemPrompt = null
    } = data;
    
    if (idempotencyKey) {
      try {
        const checkRes = await pool.query(
          `SELECT * FROM video_generations WHERE user_id = $1 AND idempotency_key = $2 ORDER BY created_at DESC LIMIT 1`,
          [userId, idempotencyKey]
        );
        if (checkRes.rows && checkRes.rows[0]) return checkRes.rows[0];
      } catch (e) {}
    }
    
    const query = `
      INSERT INTO video_generations (
        user_id, user_prompt, original_user_prompt, system_prompt_id, system_prompt,
        video_model, selected_llms, reference_images, refined_prompts,
        status, access_level, idempotency_key, 
        reference_image_used, include_reference_image, reference_image_model,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
      RETURNING *
    `;
    
    const values = [
      userId, userPrompt, originalUserPrompt || userPrompt, systemPromptId, 
      typeof systemPrompt === 'object' ? JSON.stringify(systemPrompt) : (systemPrompt || null),
      videoModel, JSON.stringify(selectedLLMs || []), JSON.stringify(referenceImages || []), 
      JSON.stringify(refinedPrompts || {}), status, accessLevel || 'user', idempotencyKey,
      Boolean(referenceImageUsed) || (Array.isArray(referenceImages) && referenceImages.length > 0) || false,
      Boolean(includeReferenceImage) || (Array.isArray(referenceImages) && referenceImages.length > 0) || false,
      referenceImageModel || null
    ];
    
    try {
      const result = await pool.query(query, values);
      console.log(`[Database] Created generation record: ${result.rows[0].id}`);
      return result.rows[0];
    } catch (error) {
      if (error.message.includes('does not exist')) {
        console.log("🛠️ [Auto-Heal: Create] Patching database...");
        await pool.query(AUTO_HEAL_SCRIPT);
        const retryResult = await pool.query(query, values);
        return retryResult.rows[0];
      }
      throw new Error(`Error creating video generation: ${error.message}`);
    }
  }

  static async findById(id) {
    const { rows } = await pool.query('SELECT * FROM video_generations WHERE id = $1', [id]);
    return rows[0];
  }

  static async findByUserId(userId, limit = 50, offset = 0) {
    const query = `
      SELECT vg.*, sp.name as system_prompt_name, sp.content as system_prompt_content
      FROM video_generations vg
      LEFT JOIN system_prompts sp ON vg.system_prompt_id = sp.id
      WHERE vg.user_id = $1 ORDER BY vg.created_at DESC LIMIT $2 OFFSET $3
    `;
    const { rows } = await pool.query(query, [userId, limit, offset]);
    return rows;
  }

  static async updateGeneration(id, updateData) {
    const { 
      status, generatedVideos, comments, tags, flagged, 
      progress, error, videoModel, refinedPrompts 
    } = updateData;
    
    const query = `
      UPDATE video_generations 
      SET status = COALESCE($2, status),
          generated_videos = COALESCE($3, generated_videos),
          comments = COALESCE($4, comments),
          tags = COALESCE($5, tags),
          flagged = COALESCE($6, flagged),
          progress = COALESCE($7, progress),
          error = COALESCE($8, error),
          video_model = COALESCE($9, video_model),
          refined_prompts = COALESCE($10, refined_prompts),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [
      id, status || null, generatedVideos ? JSON.stringify(generatedVideos) : null,
      comments || null, tags ? JSON.stringify(tags) : null,
      flagged !== undefined ? flagged : null, progress !== undefined ? progress : null,
      error || null, videoModel || null, refinedPrompts ? JSON.stringify(refinedPrompts) : null
    ];
    
    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (err) {
      if (err.message.includes('does not exist')) {
        console.log("🛠️ [Auto-Heal: Update] Patching database...");
        await pool.query(AUTO_HEAL_SCRIPT);
        const retryResult = await pool.query(query, values);
        return retryResult.rows[0];
      }
      throw new Error(`Error updating generation: ${err.message}`);
    }
  }

  static async update(id, data) { return this.updateGeneration(id, data); }
  static async delete(id) {
    const { rows } = await pool.query('DELETE FROM video_generations WHERE id = $1 RETURNING *', [id]);
    return rows[0];
  }
}

module.exports = VideoGeneration;