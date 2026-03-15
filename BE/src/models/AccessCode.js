const db = require('../config/database');
const pool = db.pool; // Add this line to get pool from the database module
const { generateAccessCode } = require('../utils/codeGenerator');

class AccessCode {
  static async create(userId, isAdminCode = false) {
    const query = `
      INSERT INTO access_codes (code, user_id, is_admin_code, expires_at)
      VALUES ($1, $2, $3, NULL)
      RETURNING *
    `;
    const values = [this.generateCode(), userId, isAdminCode];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async createForNewUser(userId) {
    const accessCode = this.generateCode();
    console.log('Creating access code for user:', userId, 'Code:', accessCode);
    
    const query = `
      INSERT INTO access_codes (code, user_id, is_admin_code, is_active, expires_at)
      VALUES ($1, $2, $3, $4, NULL)
      RETURNING *
    `;
    const values = [accessCode, userId, false, true];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async createWithCode(userId, code) {
    console.log('Creating access code for user:', userId, 'Code:', code);
    
    const query = `
      INSERT INTO access_codes (code, user_id, is_admin_code, is_active, expires_at)
      VALUES ($1, $2, $3, $4, NULL)
      RETURNING *
    `;
    const values = [code, userId, false, true];
    console.log('Executing access code query with values:', values);
    
    const result = await pool.query(query, values);
    console.log('Access code created successfully:', result.rows[0]);
    return result.rows[0];
  }

  static async verify(code) {
    const client = await db.getClient();
    try {
      await client.query('BEGIN');
      
      const result = await client.query(
        `SELECT ac.*, u.* 
         FROM access_codes ac
         LEFT JOIN users u ON ac.user_id = u.id
         WHERE ac.code = $1 AND ac.is_active = true`,
        [code]
      );

      if (result.rows.length === 0) {
        await client.query('COMMIT');
        return null;
      }

      const accessCode = result.rows[0];
      
      // Check if user is active
      if (!accessCode.status || accessCode.status.toLowerCase() !== 'active') {
        await client.query('COMMIT');
        return { error: 'INACTIVE_USER' };
      }
      
      // Check if code is active
      if (!accessCode.is_active) {
        await client.query('COMMIT');
        return { error: 'INACTIVE_CODE' };
      }

      // Update last used timestamp
      await client.query(
        `UPDATE access_codes 
         SET last_used = NOW() 
         WHERE code = $1`,
        [code]
      );

      await client.query('COMMIT');
      return accessCode;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async deactivateCode(code) {
    const query = `
      UPDATE access_codes 
      SET is_active = false 
      WHERE code = $1
      RETURNING *
    `;
    const result = await pool.query(query, [code]);
    return result.rows[0];
  }

  static async getUserCodes(userId) {
    const query = `
      SELECT * FROM access_codes 
      WHERE user_id = $1 
      ORDER BY created_at DESC
    `;
    const result = await pool.query(query, [userId]);
    return result.rows;
  }

  static async createCode(userId) {
    const now = new Date();

    const result = await db.query(
      `INSERT INTO access_codes (code, user_id, is_active, created_at, expires_at)
       VALUES ($1, $2, true, $3, NULL)
       RETURNING *`,
      [this.generateCode(), userId, now]
    );

    return result.rows[0];
  }

  static generateCode() {
    return generateAccessCode();
  }
}

module.exports = AccessCode;