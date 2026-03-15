const db = require('../config/database');

class Session {
  static async create(userId, token) {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const query = `
      INSERT INTO sessions (user_id, token, expires_at)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    const values = [userId, token, expiresAt];
    const result = await db.pool.query(query, values);
    return result.rows[0];
  }

  static async validate(token) {
    const query = `
      SELECT s.*, u.* 
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token = $1 AND s.expires_at > NOW()
    `;
    const result = await db.pool.query(query, [token]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return result.rows[0];
  }

  static async updateActivity(token) {
    const query = `
      UPDATE sessions 
      SET created_at = NOW() 
      WHERE token = $1
    `;
    await db.pool.query(query, [token]);
  }

  static async delete(token) {
    const query = `
      DELETE FROM sessions 
      WHERE token = $1
    `;
    await db.pool.query(query, [token]);
  }

  static async deleteExpired() {
    try {
      console.log('Starting safe session cleanup...');
      
      // Use the safe cleanup function that prevents user deletion
      const query = `SELECT cleanup_expired_sessions_safely() as deleted_count`;
      const result = await db.pool.query(query);
      
      const deletedCount = result.rows[0].deleted_count;
      console.log(`✅ Safely cleaned up ${deletedCount} expired sessions. Users remain unaffected.`);
      
      return deletedCount;
    } catch (error) {
      console.error('❌ Error during session cleanup:', error);
      
      // Fallback to manual cleanup with additional safety checks
      if (error.message.includes('function cleanup_expired_sessions_safely() does not exist')) {
        console.log('Using fallback cleanup method...');
        return await this.deleteExpiredFallback();
      }
      
      throw error;
    }
  }

  static async deleteExpiredFallback() {
    try {
      // Get user count before cleanup
      const userCountBefore = await db.pool.query('SELECT COUNT(*) as count FROM users WHERE status = \'active\'');
      const beforeCount = parseInt(userCountBefore.rows[0].count);
      
      console.log(`Users before cleanup: ${beforeCount}`);
      
      // Delete expired sessions
      const query = `
        DELETE FROM sessions 
        WHERE expires_at < NOW()
      `;
      const result = await db.pool.query(query);
      
      // Get user count after cleanup
      const userCountAfter = await db.pool.query('SELECT COUNT(*) as count FROM users WHERE status = \'active\'');
      const afterCount = parseInt(userCountAfter.rows[0].count);
      
      console.log(`Users after cleanup: ${afterCount}`);
      
      if (beforeCount !== afterCount) {
        throw new Error(`CRITICAL: User count changed from ${beforeCount} to ${afterCount} during session cleanup!`);
      }
      
      console.log(`✅ Fallback cleanup completed. Deleted ${result.rowCount} expired sessions.`);
      return result.rowCount;
    } catch (error) {
      console.error('❌ Fallback cleanup failed:', error);
      throw error;
    }
  }

  static async getUserSessions(userId) {
    const query = `
      SELECT * FROM sessions 
      WHERE user_id = $1 AND expires_at > NOW()
      ORDER BY created_at DESC
    `;
    const result = await db.pool.query(query, [userId]);
    return result.rows;
  }

  static async update(oldToken, newToken) {
    console.log('=== Session.update called ===');
    console.log('Old token length:', oldToken ? oldToken.length : 0);
    console.log('New token length:', newToken ? newToken.length : 0);
    
    // For session extension, always set to 24 hours from now
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    console.log('Setting expiration to 24 hours from now (extension)');
    console.log('Expiration time:', expiresAt);
    
    const query = `
      UPDATE sessions 
      SET token = $1, expires_at = $2, created_at = NOW()
      WHERE token = $3
      RETURNING *
    `;
    console.log('Executing update query...');
    const result = await db.pool.query(query, [newToken, expiresAt, oldToken]);
    console.log('Update query result rows:', result.rows.length);
    console.log('Updated session:', result.rows[0]);
    
    return result.rows[0];
  }

  static async findByToken(token) {
    const query = `
      SELECT * FROM sessions 
      WHERE token = $1
    `;
    const result = await db.pool.query(query, [token]);
    return result.rows[0];
  }

  // New method to verify user persistence after session operations
  static async verifyUserPersistence(userId) {
    try {
      const query = `
        SELECT id, username, email, status 
        FROM users 
        WHERE id = $1
      `;
      const result = await db.pool.query(query, [userId]);
      
      if (result.rows.length === 0) {
        throw new Error(`User ${userId} not found in database!`);
      }
      
      const user = result.rows[0];
      console.log(`✅ User ${userId} (${user.name}) verified as active in database`);
      return user;
    } catch (error) {
      console.error(`❌ User persistence verification failed for user ${userId}:`, error);
      throw error;
    }
  }
}

module.exports = Session;
