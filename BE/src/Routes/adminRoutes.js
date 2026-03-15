const express = require('express');
const router = express.Router();
const { 
  generateUserAccessCode, 
  createNewUser, 
  getAllUsers, 
  updateUser, 
  deleteUser,
  getAllGenerations,
  getVideoGenerations,
  getAdminGeneration,
  updateAdminGeneration,
  deleteAdminGeneration,
  flagVideo
} = require('../controllers/adminController');
const { authenticateToken, isAdmin } = require('../middleware/auth');

// Protected routes - require authentication and admin privileges
router.post('/generate-code', authenticateToken, isAdmin, generateUserAccessCode);
router.post('/create-user', authenticateToken, isAdmin, createNewUser);
router.get('/users', authenticateToken, isAdmin, getAllUsers);
router.put('/users/:id', authenticateToken, isAdmin, updateUser);
router.delete('/users/:id', authenticateToken, isAdmin, deleteUser);

// Admin Generation Management Routes
router.get('/generations', authenticateToken, isAdmin, getAllGenerations);
router.get('/video-generations', authenticateToken, isAdmin, getVideoGenerations);
router.get('/generations/:id', authenticateToken, isAdmin, getAdminGeneration);
router.put('/generations/:id', authenticateToken, isAdmin, updateAdminGeneration);
router.delete('/generations/:id', authenticateToken, isAdmin, deleteAdminGeneration);
router.post('/generations/:id/flag', authenticateToken, isAdmin, flagVideo);

// Health check endpoint (no auth required)
router.get('/health', async (req, res) => {
  try {
    const { pool } = require('../config/database');
    const result = await pool.query('SELECT 1 as test');
    res.json({ 
      status: 'healthy', 
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'unhealthy', 
      database: 'disconnected',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test endpoint for video generations (no auth required)
router.get('/test-video-generations', async (req, res) => {
  try {
    const { pool } = require('../config/database');
    
    // Try to get just 5 records with a simple query
    const result = await pool.query(`
      SELECT id, user_id, user_prompt, created_at 
      FROM video_generations 
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    res.json({ 
      status: 'success', 
      count: result.rows.length,
      data: result.rows,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Ultra-simple test endpoint - just 1 record, no ORDER BY
router.get('/ultra-simple-test', async (req, res) => {
  try {
    const { pool } = require('../config/database');
    
    // Try to get just 1 record with the simplest possible query
    const result = await pool.query('SELECT id FROM video_generations LIMIT 1');
    
    res.json({ 
      status: 'success', 
      count: result.rows.length,
      data: result.rows,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Streaming endpoint to get additional data
router.get('/stream-video-generations', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { offset = 0, limit = 10, filters = {} } = req.query;
    
    // Set headers for streaming
    res.writeHead(200, {
      'Content-Type': 'text/plain',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });
    
    const { pool } = require('../config/database');
    const client = await pool.connect();
    
    try {
      // Build WHERE clause for filters
      let whereClause = '';
      let filterValues = [];
      let valueIndex = 1;
      
      if (filters.userId) {
        whereClause += ` WHERE vg.user_id = $${valueIndex}`;
        filterValues.push(filters.userId);
        valueIndex++;
      }
      
      if (filters.status) {
        whereClause += whereClause ? ` AND vg.status = $${valueIndex}` : ` WHERE vg.status = $${valueIndex}`;
        filterValues.push(filters.status);
        valueIndex++;
      }
      
      if (filters.videoModel) {
        whereClause += whereClause ? ` AND vg.video_model = $${valueIndex}` : ` WHERE vg.video_model = $${valueIndex}`;
        filterValues.push(filters.videoModel);
        valueIndex++;
      }
      
      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM video_generations vg
        ${whereClause}
      `;
      
      const countResult = await client.query(countQuery, filterValues);
      const totalCount = parseInt(countResult.rows[0].total);
      
      // Send initial info
      res.write(`data: ${JSON.stringify({
        type: 'info',
        totalCount,
        message: `Starting to stream ${totalCount} records from offset ${offset}`
      })}\n\n`);
      
      // Stream data in small batches
      let currentOffset = parseInt(offset);
      const batchSize = 5;
      
      while (currentOffset < totalCount) {
        try {
          // Set timeout for this batch
          await client.query(`SET statement_timeout = 3000`);
          
          const batchQuery = `
            SELECT vg.id, vg.user_id, vg.user_prompt, vg.system_prompt, vg.video_model, 
                   vg.selected_llms, vg.reference_images, vg.refined_prompts, vg.status, 
                   vg.generated_videos, vg.comments, vg.tags, vg.flagged, vg.created_at,
                   COALESCE(u.name, u.author, 'User ' || vg.user_id) as user_name, 
                   COALESCE(u.author, u.name, 'Unknown') as user_author
            FROM video_generations vg
            LEFT JOIN users u ON vg.user_id = u.id
            ${whereClause}
            ORDER BY vg.created_at DESC
            LIMIT $${valueIndex} OFFSET $${valueIndex + 1}
          `;
          
          const batchValues = [...filterValues, batchSize, currentOffset];
          const batchResult = await client.query(batchQuery, batchValues);
          
          if (batchResult.rows.length === 0) break;
          
          // Send batch data
          res.write(`data: ${JSON.stringify({
            type: 'data',
            offset: currentOffset,
            count: batchResult.rows.length,
            data: batchResult.rows,
            progress: Math.round((currentOffset / totalCount) * 100)
          })}\n\n`);
          
          currentOffset += batchSize;
          
          // Small delay between batches
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (batchError) {
          console.error(`Streaming error at offset ${currentOffset}:`, batchError);
          res.write(`data: ${JSON.stringify({
            type: 'error',
            offset: currentOffset,
            error: batchError.message
          })}\n\n`);
          currentOffset += batchSize;
        }
      }
      
      // Send completion message
      res.write(`data: ${JSON.stringify({
        type: 'complete',
        message: `Streaming complete. Total processed: ${currentOffset}`
      })}\n\n`);
      
    } finally {
      client.release();
    }
    
    res.end();
    
  } catch (error) {
    res.write(`data: ${JSON.stringify({
      type: 'error',
      error: error.message
    })}\n\n`);
    res.end();
  }
});

// Get all registered users for filter dropdown
router.get('/all-users', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { pool } = require('../config/database');
    
    // Get all users with basic info for filters
    const result = await pool.query(`
      SELECT id, name, author, country, access_type, created_at
      FROM users
      ORDER BY created_at DESC
    `);
    
    res.json({ 
      success: true,
      users: result.rows,
      count: result.rows.length
    });
  } catch (error) {
    console.error('Error getting all users:', error);
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
});

module.exports = router;