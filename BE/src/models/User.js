const db = require('../config/database');

class User {
  static async findById(id) {
    const query = 'SELECT * FROM users WHERE id = $1';
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  static async findByEmail(email) {
    const query = 'SELECT * FROM users WHERE email = $1';
    const result = await db.query(query, [email]);
    return result.rows[0];
  }

  static async create(userData) {
    const client = await db.getClient();
    
    try {
      await client.query('BEGIN');
      
      // Generate username from email if not provided
      const username = userData.username || userData.email.split('@')[0] || 'user_' + Date.now();
      
      let userResult;
      try {
        // Preferred insert with allowlist columns
        userResult = await client.query(
          `INSERT INTO users (
            username, name, email, password_hash, author, country,
            access_type, image_model, video_model,
            gen_limit, admin_flag,
            allowed_image_models, allowed_video_models, allowed_system_prompts,
            status, user_pin, date_added
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, CURRENT_TIMESTAMP)
          RETURNING *`,
          [
            username,
            userData.name || 'User',
            userData.email,
            null, // password_hash - not used in this system, using access codes instead
            userData.author || null,
            userData.country || null,
            userData.accessType || 'Standard',
            userData.imageModel || 'All',
            userData.videoModel || 'All',
            userData.genLimit || 100,
            userData.adminFlag || '0',
            JSON.stringify(userData.allowedImageModels || null),
            JSON.stringify(userData.allowedVideoModels || null),
            JSON.stringify(userData.allowedSystemPrompts || null),
            userData.status || 'Active',
            userData.userPin || null
          ]
        );
      } catch (err) {
        // Fallback for environments missing allowlist columns
        if (err && (err.code === '42703' || /column .* does not exist/i.test(err.message))) {
          userResult = await client.query(
            `INSERT INTO users (
              username, name, email, password_hash, author, country,
              access_type, image_model, video_model,
              gen_limit, admin_flag,
              status, user_pin, date_added
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
            RETURNING *`,
            [
              username,
              userData.name || 'User',
              userData.email,
              null,
              userData.author || null,
              userData.country || null,
              userData.accessType || 'Standard',
              userData.imageModel || 'All',
              userData.videoModel || 'All',
              userData.genLimit || 100,
              userData.adminFlag || '0',
              userData.status || 'Active',
              userData.userPin || null
            ]
          );
        } else {
          throw err;
        }
      }

      await client.query('COMMIT');
      return userResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async getAllUsers() {
    // Compute UTC-noon aligned day start and week start timestamps
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();
    const date = now.getUTCDate();
    const utcNoonToday = new Date(Date.UTC(year, month, date, 12, 0, 0, 0));
    const dayStart = now.getUTCHours() >= 12 ? utcNoonToday : new Date(utcNoonToday.getTime() - 24 * 60 * 60 * 1000);
    const weekStart = new Date(dayStart.getTime() - 7 * 24 * 60 * 60 * 1000);

    const query = `
      SELECT 
        u.*,
        ac.code as current_access_code,
        ac.is_active as code_is_active,
        ac.expires_at as code_expires_at,
        -- Lifetime totals (completed only). Count videos by number of generated items, not rows
        COALESCE(
          (SELECT COUNT(*) FROM prompts p WHERE p.user_id = u.id AND p.status = 'completed') +
          (SELECT COUNT(*) FROM image_generations ig WHERE ig.user_id = u.id AND ig.status = 'completed') +
          (SELECT COALESCE(SUM(jsonb_array_length(vg.generated_videos)), 0) FROM video_generations vg WHERE vg.user_id = u.id AND vg.status = 'completed'),
          0
        ) as total_gens,
        -- Video-only totals (completed only)
        COALESCE(
          (SELECT COALESCE(SUM(jsonb_array_length(vg.generated_videos)), 0) FROM video_generations vg WHERE vg.user_id = u.id AND vg.status = 'completed'),
          0
        ) as total_video_gens,
        -- Today (current UTC-noon window) totals
        COALESCE(
          (SELECT COUNT(*) FROM prompts p WHERE p.user_id = u.id AND p.status = 'completed' AND p.created_at >= $1) +
          (SELECT COUNT(*) FROM image_generations ig WHERE ig.user_id = u.id AND ig.status = 'completed' AND ig.created_at >= $1) +
          (SELECT COALESCE(SUM(jsonb_array_length(vg.generated_videos)), 0) FROM video_generations vg WHERE vg.user_id = u.id AND vg.status = 'completed' AND vg.created_at >= $1),
          0
        ) as today_gens,
        -- Today video-only totals
        COALESCE(
          (SELECT COALESCE(SUM(jsonb_array_length(vg.generated_videos)), 0) FROM video_generations vg WHERE vg.user_id = u.id AND vg.status = 'completed' AND vg.created_at >= $1),
          0
        ) as today_video_gens,
        -- This week (last 7 days from UTC-noon window start)
        COALESCE(
          (SELECT COUNT(*) FROM prompts p WHERE p.user_id = u.id AND p.status = 'completed' AND p.created_at >= $2) +
          (SELECT COUNT(*) FROM image_generations ig WHERE ig.user_id = u.id AND ig.status = 'completed' AND ig.created_at >= $2) +
          (SELECT COALESCE(SUM(jsonb_array_length(vg.generated_videos)), 0) FROM video_generations vg WHERE vg.user_id = u.id AND vg.status = 'completed' AND vg.created_at >= $2),
          0
        ) as week_gens
        ,
        -- Week video-only totals
        COALESCE(
          (SELECT COALESCE(SUM(jsonb_array_length(vg.generated_videos)), 0) FROM video_generations vg WHERE vg.user_id = u.id AND vg.status = 'completed' AND vg.created_at >= $2),
          0
        ) as week_video_gens
      FROM users u
      LEFT JOIN LATERAL (
        SELECT * FROM access_codes 
        WHERE user_id = u.id 
        ORDER BY created_at DESC 
        LIMIT 1
      ) ac ON true
      ORDER BY u.date_added DESC
    `;

    const result = await db.query(query, [dayStart, weekStart]);
    return result.rows;
  }

  static async updateUser(id, userData) {
    const client = await db.getClient();
    
    try {
      await client.query('BEGIN');

      // Update user (excluding userPin for security)
      const userResult = await client.query(`
        UPDATE users SET
          name = $1, email = $2, author = $3, country = $4,
          access_type = $5, image_model = $6, video_model = $7,
          gen_limit = $8, admin_flag = $9,
          allowed_image_models = $10, allowed_video_models = $11, allowed_system_prompts = $12,
          status = $13
        WHERE id = $14
        RETURNING *
      `, [
        userData.name || userData.username || 'user_' + Date.now(),
        userData.email, userData.author, userData.country,
        userData.accessType, userData.imageModel, userData.videoModel,
        userData.genLimit, userData.adminFlag,
        userData.allowedImageModels ? JSON.stringify(userData.allowedImageModels) : null,
        userData.allowedVideoModels ? JSON.stringify(userData.allowedVideoModels) : null,
        userData.allowedSystemPrompts ? JSON.stringify(userData.allowedSystemPrompts) : null,
        userData.status, id
      ]);

      // Note: User PIN cannot be updated through this function for security reasons
      // Access codes should be managed separately through dedicated functions

      await client.query('COMMIT');
      return userResult.rows[0];

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error in user update:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  static async deleteUser(id) {
    const query = 'DELETE FROM users WHERE id = $1 RETURNING *';
    const result = await db.query(query, [id]);
    return result.rows[0];
  }

  static async updateUserPin(id, userPin) {
    const query = 'UPDATE users SET user_pin = $1 WHERE id = $2 RETURNING *';
    const result = await db.query(query, [userPin, id]);
    return result.rows[0];
  }
}

module.exports = User;

