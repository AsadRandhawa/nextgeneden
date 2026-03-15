const { pool } = require('../config/database');

class RecentPrompt {
  static async create(userId, userPrompt, refinedPrompt = null, llmModelName = null) {
    const query = `
      INSERT INTO recent_prompts (user_id, user_prompt, refined_prompt, llm_model_name, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [userId, userPrompt, refinedPrompt, llmModelName]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error creating recent prompt: ${error.message}`);
    }
  }

  static async getByUserId(userId, limit = 20) {
    const query = `
      SELECT id, user_prompt, refined_prompt, llm_model_name, created_at 
      FROM recent_prompts 
      WHERE user_id = $1 
      ORDER BY created_at DESC 
      LIMIT $2
    `;
    
    try {
      const result = await pool.query(query, [userId, limit]);
      return result.rows;
    } catch (error) {
      throw new Error(`Error getting recent prompts: ${error.message}`);
    }
  }

  static async deleteById(id, userId) {
    const query = `
      DELETE FROM recent_prompts 
      WHERE id = $1 AND user_id = $2 
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [id, userId]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error deleting recent prompt: ${error.message}`);
    }
  }

  static async clearByUserId(userId) {
    const query = `
      DELETE FROM recent_prompts 
      WHERE user_id = $1
    `;
    
    try {
      await pool.query(query, [userId]);
    } catch (error) {
      throw new Error(`Error clearing recent prompts: ${error.message}`);
    }
  }

  static async updateWithRefinedData(id, refinedPrompt, llmModelName) {
    const query = `
      UPDATE recent_prompts 
      SET refined_prompt = $1, llm_model_name = $2, updated_at = NOW()
      WHERE id = $3 
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [refinedPrompt, llmModelName, id]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error updating recent prompt with refined data: ${error.message}`);
    }
  }

  static async deleteById(id) {
    const query = `
      DELETE FROM recent_prompts 
      WHERE id = $1 
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error deleting recent prompt: ${error.message}`);
    }
  }
}

module.exports = RecentPrompt;
