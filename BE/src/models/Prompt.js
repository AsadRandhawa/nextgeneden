const { pool } = require('../config/database');

class Prompt {
  static async create(promptData) {
    // Bulletproof ID extraction: grabs it whether it's named userId or user_id
    const userId = promptData.userId || promptData.user_id;
    
    const query = `
      INSERT INTO prompts (
        user_id, type, content, model, settings, status, result_url, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING *;
    `;
    
    const values = [
      userId,
      promptData.type || 'image',
      promptData.content,
      promptData.model || null,
      promptData.settings ? JSON.stringify(promptData.settings) : '{}',
      promptData.status || 'processing',
      promptData.result_url || null
    ];
    
    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error creating prompt: ${error.message}`);
    }
  }

  static async findById(id) {
    const query = 'SELECT * FROM prompts WHERE id = $1';
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error finding prompt: ${error.message}`);
    }
  }

  static async findByUserId(userId, type = null) {
    let query = 'SELECT * FROM prompts WHERE user_id = $1';
    let values = [userId];
    
    if (type) {
      query += ' AND type = $2';
      values.push(type);
    }
    
    query += ' ORDER BY created_at DESC';
    
    try {
      const result = await pool.query(query, values);
      return result.rows;
    } catch (error) {
      throw new Error(`Error finding prompts: ${error.message}`);
    }
  }

  static async update(id, updateData) {
    // Extract fields, including result_url so the image actually saves!
    const { content, status, result_url } = updateData;
    
    const query = `
      UPDATE prompts 
      SET content = COALESCE($2, content),
          status = COALESCE($3, status),
          result_url = COALESCE($4, result_url),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [
      id, 
      content || null, 
      status || null,
      result_url || null
    ];
    
    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error updating prompt: ${error.message}`);
    }
  }

  static async delete(id) {
    const query = 'DELETE FROM prompts WHERE id = $1 RETURNING *';
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error deleting prompt: ${error.message}`);
    }
  }
}

module.exports = Prompt;