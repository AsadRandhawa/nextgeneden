const { pool } = require('../config/database');

class DatabaseRateLimitStore {
  constructor() {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000); // Clean up every 5 minutes
  }

  async get(key) {
    try {
      const result = await pool.query(
        'SELECT attempts, reset_time FROM rate_limit_store WHERE key = $1',
        [key]
      );
      
      if (result.rows.length === 0) {
        return { totalHits: 0, resetTime: null };
      }
      
      const row = result.rows[0];
      const now = Date.now();
      
      // If the reset time has passed, return empty (don't delete here to avoid blocking)
      if (row.reset_time && now > row.reset_time) {
        return { totalHits: 0, resetTime: null };
      }
      
      return {
        totalHits: row.attempts,
        resetTime: row.reset_time
      };
    } catch (error) {
      console.error('Error getting rate limit data:', error);
      // Return empty on error to allow requests through
      return { totalHits: 0, resetTime: null };
    }
  }

  async increment(key, windowMs) {
    try {
      const now = Date.now();
      const resetTime = now + windowMs;
      
      // Try to insert or update
      const result = await pool.query(`
        INSERT INTO rate_limit_store (key, attempts, reset_time, created_at, updated_at)
        VALUES ($1, 1, $2, $3, $3)
        ON CONFLICT (key) 
        DO UPDATE SET 
          attempts = rate_limit_store.attempts + 1,
          updated_at = $3
        RETURNING attempts
      `, [key, resetTime, now]);
      
      return {
        totalHits: result.rows[0].attempts,
        resetTime: resetTime
      };
    } catch (error) {
      console.error('Error incrementing rate limit:', error);
      // Return a safe fallback that allows the request through
      return { totalHits: 1, resetTime: Date.now() + windowMs };
    }
  }

  async decrement(key) {
    try {
      await pool.query(
        'UPDATE rate_limit_store SET attempts = GREATEST(attempts - 1, 0) WHERE key = $1',
        [key]
      );
    } catch (error) {
      console.error('Error decrementing rate limit:', error);
    }
  }

  async delete(key) {
    try {
      await pool.query('DELETE FROM rate_limit_store WHERE key = $1', [key]);
    } catch (error) {
      console.error('Error deleting rate limit data:', error);
    }
  }

  async cleanup() {
    try {
      const now = Date.now();
      await pool.query(
        'DELETE FROM rate_limit_store WHERE reset_time < $1',
        [now]
      );
    } catch (error) {
      console.error('Error cleaning up rate limit store:', error);
    }
  }

  async resetKey(key) {
    try {
      await pool.query('DELETE FROM rate_limit_store WHERE key = $1', [key]);
    } catch (error) {
      console.error('Error resetting rate limit key:', error);
    }
  }

  async shutdown() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

module.exports = DatabaseRateLimitStore;
