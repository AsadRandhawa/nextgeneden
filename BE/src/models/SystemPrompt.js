const { pool } = require('../config/database');

class SystemPrompt {
  static async create(promptData) {
    const { 
      name, 
      content, 
      version = '1.0', 
      description, 
      createdBy, 
      isDefault = false,
      category = 'general',
      author_initials,
      parent_id = null
    } = promptData;
    
    // Check if name already exists and make it unique
    let finalName = name;
    let counter = 1;
    
    while (true) {
      try {
        const existingPrompt = await this.findByName(finalName);
        if (existingPrompt.length === 0) {
          break; // Name is unique
        }
        // Name exists, append counter
        finalName = `${name} (${counter})`;
        counter++;
      } catch (error) {
        // If findByName fails, assume name is unique
        break;
      }
    }
    
    const query = `
      INSERT INTO system_prompts (
        name, content, version, description, created_by, 
        is_default, category, author_initials, parent_id, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
      RETURNING *
    `;
    
    const values = [finalName, content, version, description, createdBy, isDefault, category, author_initials, parent_id];
    
    console.log('SystemPrompt.create - Values being inserted:', {
      finalName, content, version, description, createdBy, isDefault, category, author_initials, parent_id
    });
    
    try {
      const result = await pool.query(query, values);
      console.log('SystemPrompt.create - Database result:', result.rows[0]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error creating system prompt: ${error.message}`);
    }
  }

  static async findById(id) {
    const query = 'SELECT * FROM system_prompts WHERE id = $1';
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error finding system prompt: ${error.message}`);
    }
  }

  static async findByName(name) {
    const query = 'SELECT * FROM system_prompts WHERE name = $1 ORDER BY version DESC';
    
    try {
      const result = await pool.query(query, [name]);
      return result.rows;
    } catch (error) {
      throw new Error(`Error finding system prompt by name: ${error.message}`);
    }
  }

  static async getAll(includeInactive = false) {
    let query = `
      SELECT 
        sp.*,
        COALESCE(usage_stats.total_uses, 0) as trials,
        COALESCE(sp.comment_count, 0) as comment_count
      FROM system_prompts sp
      LEFT JOIN (
        SELECT 
          system_prompt_id,
          COUNT(*) as total_uses
        FROM system_prompt_usage
        GROUP BY system_prompt_id
      ) usage_stats ON sp.id = usage_stats.system_prompt_id
      WHERE sp.is_active = true
      ORDER BY sp.wilson_lower_bound DESC, COALESCE(usage_stats.total_uses, 0) DESC, sp.name ASC
    `;
    
    if (includeInactive) {
      query = `
        SELECT 
          sp.*,
          COALESCE(usage_stats.total_uses, 0) as trials,
          COALESCE(sp.comment_count, 0) as comment_count
        FROM system_prompts sp
        LEFT JOIN (
          SELECT 
            system_prompt_id,
            COUNT(*) as total_uses
          FROM system_prompt_usage
          GROUP BY system_prompt_id
        ) usage_stats ON sp.id = usage_stats.system_prompt_id
        ORDER BY sp.wilson_lower_bound DESC, COALESCE(usage_stats.total_uses, 0) DESC, sp.name ASC
      `;
    }
    
    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      throw new Error(`Error getting all system prompts: ${error.message}`);
    }
  }

  static async getByCategory(category) {
    const query = `
      SELECT * FROM system_prompts 
      WHERE category = $1 AND is_active = true 
      ORDER BY wilson_lower_bound DESC, total_uses DESC, name ASC
    `;
    
    try {
      const result = await pool.query(query, [category]);
      return result.rows;
    } catch (error) {
      throw new Error(`Error getting system prompts by category: ${error.message}`);
    }
  }

  static async getDefault() {
    const query = 'SELECT * FROM system_prompts WHERE is_default = true AND is_active = true LIMIT 1';
    
    try {
      const result = await pool.query(query);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error getting default system prompt: ${error.message}`);
    }
  }

  static async getTopRated(limit = 10) {
    const query = `
      SELECT * FROM system_prompts 
      WHERE is_active = true 
      ORDER BY wilson_lower_bound DESC, total_uses DESC 
      LIMIT $1
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      throw new Error(`Error getting top rated system prompts: ${error.message}`);
    }
  }

  static async update(id, updateData) {
    const { 
      name, 
      content, 
      version, 
      description, 
      isDefault, 
      category,
      isActive,
      author_initials
    } = updateData;
    
    const query = `
      UPDATE system_prompts 
      SET name = COALESCE($2, name),
          content = COALESCE($3, content),
          version = COALESCE($4, version),
          description = COALESCE($5, description),
          is_default = COALESCE($6, is_default),
          category = COALESCE($7, category),
          is_active = COALESCE($8, is_active),
          author_initials = COALESCE($9, author_initials),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [id, name, content, version, description, isDefault, category, isActive, author_initials];
    
    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error updating system prompt: ${error.message}`);
    }
  }

  static async delete(id) {
    // Check if prompt can be deleted
    const canDelete = await this.canDelete(id);
    if (!canDelete) {
      throw new Error('Cannot delete system prompt that has been used in video generation');
    }

    const query = 'DELETE FROM system_prompts WHERE id = $1 RETURNING *';
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error deleting system prompt: ${error.message}`);
    }
  }

  static async canDelete(id) {
    const query = `
      SELECT can_delete FROM system_prompts WHERE id = $1
    `;
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0]?.can_delete || false;
    } catch (error) {
      throw new Error(`Error checking if system prompt can be deleted: ${error.message}`);
    }
  }

  static async duplicate(id, userId, newName = null, author_initials = null) {
    const originalPrompt = await this.findById(id);
    if (!originalPrompt) {
      throw new Error('Original system prompt not found');
    }

    // Determine new name and version
    let finalName = newName || originalPrompt.name;
    let newVersion = '1.0';

    if (!newName) {
      // Same name, increment version
      const existingVersions = await this.findByName(originalPrompt.name);
      if (existingVersions.length > 0) {
        const latestVersion = existingVersions[0].version;
        const versionParts = latestVersion.split('.');
        const major = parseInt(versionParts[0]) || 0;
        const minor = parseInt(versionParts[1]) || 0;
        newVersion = `${major}.${minor + 1}`;
      }
    }

    // Create new prompt
    const newPrompt = {
      name: finalName,
      content: originalPrompt.content,
      version: newVersion,
      description: originalPrompt.description,
      createdBy: userId,
      category: originalPrompt.category,
      author_initials: author_initials || originalPrompt.author_initials,
      parent_id: id
    };

    const createdPrompt = await this.create(newPrompt);

    // Mark original as readonly if same name
    if (!newName) {
      await this.update(id, { is_readonly: true });
    }

    return createdPrompt;
  }

  static async createNewVersion(name, content, description, createdBy, author_initials = null) {
    // Get the latest version
    const latest = await this.findByName(name);
    const latestVersion = latest.length > 0 ? latest[0].version : '0.0';
    
    // Increment version
    const versionParts = latestVersion.split('.');
    const major = parseInt(versionParts[0]) || 0;
    const minor = parseInt(versionParts[1]) || 0;
    const newVersion = `${major}.${minor + 1}`;
    
    return this.create({
      name,
      content,
      version: newVersion,
      description,
      createdBy,
      author_initials
    });
  }

  static async addRating(systemPromptId, userId, rating, comment = null) {
    const query = `
      INSERT INTO system_prompt_ratings (system_prompt_id, user_id, rating, comment)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (system_prompt_id, user_id) 
      DO UPDATE SET rating = $3, comment = $4, created_at = NOW()
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [systemPromptId, userId, rating, comment]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error adding rating: ${error.message}`);
    }
  }

  static async trackUsage(systemPromptId, videoGenerationId, userId) {
    const query = `
      INSERT INTO system_prompt_usage (system_prompt_id, video_generation_id, user_id)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [systemPromptId, videoGenerationId, userId]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error tracking usage: ${error.message}`);
    }
  }

  static async getRatings(systemPromptId) {
    const query = `
      SELECT * FROM system_prompt_ratings 
      WHERE system_prompt_id = $1 
      ORDER BY created_at DESC
    `;
    
    try {
      const result = await pool.query(query, [systemPromptId]);
      return result.rows;
    } catch (error) {
      throw new Error(`Error getting ratings: ${error.message}`);
    }
  }

  static async getUsageStats(systemPromptId) {
    const query = `
      SELECT COUNT(*) as total_uses,
             COUNT(DISTINCT user_id) as unique_users
      FROM system_prompt_usage 
      WHERE system_prompt_id = $1
    `;
    
    try {
      const result = await pool.query(query, [systemPromptId]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error getting usage stats: ${error.message}`);
    }
  }

  static async updateCanDeleteStatus() {
    // Update can_delete status based on usage in video generations
    const query = `
      UPDATE system_prompts 
      SET can_delete = FALSE 
      WHERE id IN (
        SELECT DISTINCT system_prompt_id 
        FROM system_prompt_usage 
        WHERE system_prompt_id IS NOT NULL
      )
    `;
    
    try {
      await pool.query(query);
    } catch (error) {
      throw new Error(`Error updating can_delete status: ${error.message}`);
    }
  }

  static async getVersionHistory(name) {
    const query = `
      SELECT * FROM system_prompts 
      WHERE name = $1 
      ORDER BY version DESC
    `;
    
    try {
      const result = await pool.query(query, [name]);
      return result.rows;
    } catch (error) {
      throw new Error(`Error getting version history: ${error.message}`);
    }
  }

  static async getTotalUsageCount() {
    const query = 'SELECT COUNT(*) as total FROM system_prompt_usage';
    
    try {
      const result = await pool.query(query);
      return parseInt(result.rows[0].total);
    } catch (error) {
      throw new Error(`Error getting total usage count: ${error.message}`);
    }
  }

  static async incrementCommentCount(systemPromptId) {
    const query = `
      UPDATE system_prompts 
      SET comment_count = COALESCE(comment_count, 0) + 1
      WHERE id = $1
      RETURNING comment_count
    `;
    
    try {
      const result = await pool.query(query, [systemPromptId]);
      return result.rows[0]?.comment_count || 0;
    } catch (error) {
      throw new Error(`Error incrementing comment count: ${error.message}`);
    }
  }

  static async incrementTrialCount(systemPromptId, byCount = 1) {
    const inc = Math.max(parseInt(byCount || 1, 10), 1);
    const query = `
      UPDATE system_prompts 
      SET trials = COALESCE(trials, 0) + $2,
          total_uses = COALESCE(total_uses, 0) + $2
      WHERE id = $1
      RETURNING trials, total_uses
    `;
    
    try {
      const result = await pool.query(query, [systemPromptId, inc]);
      return {
        trials: result.rows[0]?.trials || 0,
        total_uses: result.rows[0]?.total_uses || 0
      };
    } catch (error) {
      throw new Error(`Error incrementing trial count: ${error.message}`);
    }
  }
}

module.exports = SystemPrompt;
