const AccessCode = require('../models/AccessCode');
const User = require('../models/User');
const VideoGeneration = require('../models/VideoGeneration');
const jwt = require('jsonwebtoken');
const { generateAccessCode } = require('../utils/codeGenerator');

const generateUserAccessCode = async (req, res) => {
  const { userId } = req.body;

  try {
    // Check if user exists
    let user = await User.findById(userId);
    
    // If user doesn't exist, create one with default values
    if (!user) {
      // Generate access code only
      const generatedAccessCode = generateAccessCode();
      
      const userData = {
        name: `User ${userId}`,
        email: `user${userId}@example.com`,
        author: 'Unknown',
        country: 'Unknown',
        accessType: 'Standard',
        imageModel: 'All',
        videoModel: 'All',
        systemPrompt: 'Yes',
        genLimit: '100',
        adminFlag: '0',
        status: 'Active',
        userPin: generatedAccessCode, // Store the access code as user PIN
        createdBy: req.user.userId
      };
      user = await User.create(userData);
      
      // Create access code entry with the same code
      const accessCode = await AccessCode.createWithCode(user.id, generatedAccessCode);
      res.status(201).json({ accessCode: accessCode.code });
      return;
    }

    // If user exists, generate a new access code
    const generatedAccessCode = generateAccessCode();
    const accessCode = await AccessCode.createWithCode(user.id, generatedAccessCode);
    
    // Update the user's userPin with the new access code
    await User.updateUserPin(user.id, generatedAccessCode);
    res.status(201).json({ accessCode: accessCode.code });
  } catch (error) {
    console.error('Error generating access code:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const createNewUser = async (req, res) => {
  try {
    const {
      name,
      email,
      author,
      country,
      accessType,
      imageModel,
      videoModel,
      systemPrompt,
      genLimit,
      adminFlag,
      status,
      userPin,
      phoneNumber,
      discordUsername,
      allowedImageModels,
      allowedVideoModels,
      allowedSystemPrompts
    } = req.body;

    // Check if email already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Generate access code
    const generatedAccessCode = generateAccessCode();

    // Normalize flags based on access type selection from FE
    const normalizedAdminFlag = (adminFlag === '1' || String(adminFlag).toLowerCase() === '1' || String(accessType).toLowerCase() === 'admin') ? '1' : '0';

    // Create user data object (without userPin to avoid conflicts)
    const userData = {
      name: name || 'User',
      email,
      author: author || 'Unknown',
      country: country || 'Unknown',
      accessType: accessType || 'Standard',
      imageModel: imageModel || 'All',
      videoModel: videoModel || 'All',
      systemPrompt: systemPrompt || 'Yes',
      genLimit: genLimit || "100",
      adminFlag: normalizedAdminFlag,
      allowedImageModels: allowedImageModels || null,
      allowedVideoModels: allowedVideoModels || null,
      allowedSystemPrompts: allowedSystemPrompts || null,
      status: status || "Active",
      userPin: null, // Don't set userPin initially to avoid conflicts
      createdBy: req.user.userId // Admin who created the user
    };

    // Create the user
    const newUser = await User.create(userData);

    // Create access code entry with the generated code
    const accessCode = await AccessCode.createWithCode(newUser.id, generatedAccessCode);

    // Update the user's userPin with the access code (this should not create a duplicate)
    await User.updateUserPin(newUser.id, generatedAccessCode);

    // Generate JWT token for the new user
    const token = jwt.sign(
      { 
        userId: newUser.id, 
        email: newUser.email,
        accessType: newUser.access_type,
        isAdmin: newUser.admin_flag === "1"
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      success: true,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        author: newUser.author,
        country: newUser.country,
        accessType: newUser.access_type,
        imageModel: newUser.image_model,
        videoModel: newUser.video_model,
        systemPrompt: newUser.system_prompt,
        genLimit: newUser.gen_limit,
        adminFlag: newUser.admin_flag,
        status: newUser.status,
        userPin: accessCode.code, // Use the access code instead of user PIN
        dateAdded: newUser.date_added
      },
      accessCode: accessCode.code,
      token
    });

  } catch (error) {
    console.error('Error creating new user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const users = await User.getAllUsers();
    // Load aggregate counts once and map
    let flagCountsByUser = {};
    let systemCreatedCountsByUser = {};
    let systemDuplicatedCountsByUser = {};
    try {
      const { pool } = require('../config/database');
      // Flag counts from video_generations
      const flagResult = await pool.query(
        `-- Count flagged videos per user from two sources:
         -- 1) legacy top-level flagged boolean on video_generations
         -- 2) flagged field inside each item of generated_videos JSONB array
         WITH top_level AS (
           SELECT user_id, COUNT(*)::int AS cnt
           FROM video_generations
           WHERE flagged = TRUE
           GROUP BY user_id
         ),
         per_item AS (
           SELECT vg.user_id, COUNT(*)::int AS cnt
           FROM video_generations vg
           CROSS JOIN LATERAL jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS v(video)
           WHERE (v.video->>'flagged')::boolean = TRUE
           GROUP BY vg.user_id
         )
         SELECT u.id AS user_id, COALESCE(t.cnt, 0) + COALESCE(p.cnt, 0) AS cnt
         FROM users u
         LEFT JOIN top_level t ON t.user_id = u.id
         LEFT JOIN per_item p ON p.user_id = u.id`
      );
      flagCountsByUser = flagResult.rows.reduce((acc, r) => { acc[r.user_id] = r.cnt; return acc; }, {});

      // System prompts created/duplicated counts if table/columns exist
      try {
        const createdRes = await pool.query(
          `SELECT created_by AS user_id, COUNT(*)::int AS cnt
           FROM system_prompts
           GROUP BY created_by`
        );
        systemCreatedCountsByUser = createdRes.rows.reduce((acc, r) => { acc[r.user_id] = r.cnt; return acc; }, {});
      } catch (_) {}
      try {
        const dupRes = await pool.query(
          `SELECT created_by AS user_id, COUNT(*)::int AS cnt
           FROM system_prompts
           WHERE duplicated_from IS NOT NULL
           GROUP BY created_by`
        );
        systemDuplicatedCountsByUser = dupRes.rows.reduce((acc, r) => { acc[r.user_id] = r.cnt; return acc; }, {});
      } catch (_) {}

      // Count how many ADMIN users were created by each creator
      try {
        const adminCreatedRes = await pool.query(
          `SELECT created_by AS user_id, COUNT(*)::int AS cnt
           FROM users
           WHERE admin_flag = '1'
           GROUP BY created_by`
        );
        var adminCreatedCountsByUser = adminCreatedRes.rows.reduce((acc, r) => { acc[r.user_id] = r.cnt; return acc; }, {});
      } catch (_) {
        var adminCreatedCountsByUser = {};
      }
    } catch (aggErr) {
      console.warn('Aggregation counts failed:', aggErr.message);
    }
    
    // Format users for frontend
    const formattedUsers = users.map((user, index) => {
      // Auto-set status to "Gen limited" if total generations is high
      let status = user.status;
      if (user.total_gens >= 200 && user.status === 'Active') {
        status = 'Gen limited';
      }
      
      return {
        id: user.id,
        rank: index + 1,
        name: user.name,
        email: user.email,
        country: user.country,
        dateAdded: user.date_added ? new Date(user.date_added).toLocaleDateString('en-GB') : 'N/A',
        author: user.author,
        accessType: user.access_type,
        imageModel: user.image_model,
        videoModel: user.video_model,
        systemPrompt: user.system_prompt,
        genLimit: user.gen_limit,
        // Use video-only totals for admin Users table to reflect videos generated
        totalGens: user.total_video_gens || 0,
        todayGens: user.today_video_gens || 0,
        weekGens: user.week_video_gens || 0,
        adminFlag: user.admin_flag,
        adminFlagCount: flagCountsByUser[user.id] || 0,
        createdAdminCount: (typeof adminCreatedCountsByUser !== 'undefined' ? (adminCreatedCountsByUser[user.id] || 0) : 0),
        systemPromptCreatedCount: systemCreatedCountsByUser[user.id] || 0,
        systemPromptDuplicatedCount: systemDuplicatedCountsByUser[user.id] || 0,
        status: status,
        userPin: user.current_access_code || 'N/A'
      };
    });

    res.json({ users: formattedUsers });
  } catch (error) {
    console.error('Error getting all users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const userData = req.body;

    // Load current user to apply protections/normalization
    const current = await User.findById(id);
    if (!current) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent editing Super Admin that uses the bootstrap ADMIN_ACCESS_CODE
    try {
      const adminBootstrapCode = process.env.ADMIN_ACCESS_CODE;
      if (adminBootstrapCode && String(current.current_access_code) === String(adminBootstrapCode)) {
        return res.status(403).json({ error: 'Super Admin account cannot be edited' });
      }
    } catch (_) {}

    // Normalize admin flag based on accessType/adminFlag inputs
    const incomingAccessType = userData.accessType || userData.access_type;
    const incomingAdminFlag = userData.adminFlag ?? userData.admin_flag;
    const isAdminRequested = (String(incomingAdminFlag) === '1') || (String(incomingAccessType).toLowerCase() === 'admin');

    if (isAdminRequested) {
      userData.admin_flag = '1';
      userData.access_type = 'Admin';
      // Admins are unlimited – clear any numeric gen limit
      if ('genLimit' in userData) delete userData.genLimit;
      if ('gen_limit' in userData) delete userData.gen_limit;
    } else {
      userData.admin_flag = '0';
      // Ensure a sensible default gen limit when downgrading from Admin
      const providedLimit = userData.genLimit ?? userData.gen_limit;
      const normalizedLimit = (providedLimit === undefined || providedLimit === null || String(providedLimit).trim() === '')
        ? '100'
        : String(providedLimit);
      userData.gen_limit = normalizedLimit;
      delete userData.genLimit; // prefer snake_case on DB layer
      if (!userData.access_type) userData.access_type = incomingAccessType && String(incomingAccessType).toLowerCase() !== 'admin' ? incomingAccessType : 'Standard';
    }

    const updatedUser = await User.updateUser(id, userData);
    
    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ 
      success: true, 
      user: updatedUser 
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    // Only Super Admin (assume user id 1) can delete admin accounts
    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (String(target.admin_flag) === '1' && String(req.user?.userId) !== '1') {
      return res.status(403).json({ error: 'Only Super Admin can delete admin accounts' });
    }
    
    const deletedUser = await User.deleteUser(id);
    
    if (!deletedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ 
      success: true, 
      message: 'User deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Admin Generation Management
const getAllGenerations = async (req, res) => {
  try {
    const { limit = 50, offset = 0, batchSize = 100 } = req.query;
    
    // Add rate limiting for this endpoint
    const clientIP = req.ip || req.connection.remoteAddress;
    const rateLimitKey = `generations_${clientIP}`;
    
    // Check if we need to implement rate limiting here
    // For now, we'll use the existing middleware
    
    const result = await VideoGeneration.getAllGenerations(
      parseInt(limit), 
      parseInt(offset), 
      parseInt(batchSize)
    );
    
    res.json({
      success: true,
      generations: result.generations,
      pagination: {
        totalCount: result.totalCount,
        hasMore: result.hasMore,
        nextOffset: result.nextOffset,
        currentLimit: parseInt(limit),
        currentOffset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Error getting all generations:', error);
    
    // Provide more specific error messages
    if (error.message.includes('timeout')) {
      res.status(408).json({ 
        error: 'Request timeout. Try reducing the limit or using pagination.',
        suggestion: 'Use smaller batch sizes or implement pagination'
      });
    } else if (error.message.includes('connection')) {
      res.status(503).json({ 
        error: 'Database connection issue. Please try again later.',
        suggestion: 'Check database connection and retry'
      });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
};

// New improved method for getting video generations with better error handling
const getVideoGenerations = async (req, res) => {
  try {
    const { 
      limit = 50, 
      offset = 0, 
      batchSize = 100,
      timeout = 30000,
      userId,
      status,
      videoModel
    } = req.query;
    
    // Validate parameters - use more conservative values to prevent timeouts
    const validatedLimit = Math.min(parseInt(limit) || 25, 100); // Reduced max from 500 to 100
    const validatedOffset = Math.max(parseInt(offset) || 0, 0);
    const validatedBatchSize = Math.min(parseInt(batchSize) || 50, 100); // Reduced max from 200 to 100
    const validatedTimeout = Math.min(parseInt(timeout) || 60000, 120000); // Increased default from 30s to 60s, max 120s
    
    const filters = {};
    if (userId) filters.userId = parseInt(userId);
    if (status) filters.status = status;
    if (videoModel) filters.videoModel = videoModel;
    
    const result = await VideoGeneration.getGenerationsWithPagination({
      limit: validatedLimit,
      offset: validatedOffset,
      batchSize: validatedBatchSize,
      timeout: validatedTimeout,
      filters
    });
    
    res.json({
      success: true,
      generations: result.generations,
      pagination: {
        totalCount: result.totalCount,
        hasMore: result.hasMore,
        nextOffset: result.nextOffset,
        currentPage: result.currentPage,
        totalPages: result.totalPages,
        currentLimit: validatedLimit,
        currentOffset: validatedOffset
      },
      filters: filters
    });
    
  } catch (error) {
    console.error('Error getting video generations:', error);
    
    if (error.message.includes('timeout')) {
      res.status(408).json({ 
        error: 'Query timeout - try reducing batch size or using pagination',
        suggestion: 'Use smaller batch sizes or implement pagination',
        maxBatchSize: 200,
        maxLimit: 500
      });
    } else if (error.message.includes('connection')) {
      res.status(503).json({ 
        error: 'Database connection issue. Please try again later.',
        suggestion: 'Check database connection and retry'
      });
    } else {
      res.status(500).json({ 
        error: 'Internal server error',
        details: error.message
      });
    }
  }
};

const getAdminGeneration = async (req, res) => {
  try {
    const { id } = req.params;
    
    const generation = await VideoGeneration.getGenerationById(id);
    
    if (!generation) {
      return res.status(404).json({ error: 'Generation not found' });
    }
    
    res.json({
      success: true,
      generation: generation
    });
  } catch (error) {
    console.error('Error getting generation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateAdminGeneration = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    const updatedGeneration = await VideoGeneration.updateGeneration(id, updateData);
    
    if (!updatedGeneration) {
      return res.status(404).json({ error: 'Generation not found' });
    }
    
    res.json({
      success: true,
      generation: updatedGeneration
    });
  } catch (error) {
    console.error('Error updating generation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const deleteAdminGeneration = async (req, res) => {
  try {
    const { id } = req.params;
    
    const deletedGeneration = await VideoGeneration.deleteGeneration(id);
    
    if (!deletedGeneration) {
      return res.status(404).json({ error: 'Generation not found' });
    }
    
    res.json({
      success: true,
      message: 'Generation deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting generation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const flagVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const { videoIndex } = req.body; // Get video index for per-video flagging
    
    const generation = await VideoGeneration.getGenerationById(id);
    
    if (!generation) {
      return res.status(404).json({ error: 'Generation not found' });
    }
    
    // If videoIndex is provided, flag the specific video within the generation
    if (videoIndex !== undefined && Array.isArray(generation.generated_videos)) {
      console.log(`[Admin] Flagging video at index ${videoIndex} in generation ${id}`);
      
      const updatedGeneratedVideos = generation.generated_videos.map((video, index) => {
        if (index === videoIndex) {
          const updatedVideo = { ...video, flagged: !video.flagged };
          console.log(`[Admin] Updated video ${index} flagged status to: ${updatedVideo.flagged}`);
          return updatedVideo;
        }
        return video;
      });
      
      const updatedGeneration = await VideoGeneration.updateGeneration(id, {
        generatedVideos: updatedGeneratedVideos
      });
      
      res.json({
        success: true,
        generation: updatedGeneration,
        videoIndex: videoIndex,
        flagged: updatedGeneratedVideos[videoIndex]?.flagged || false
      });
    } else {
      // Fallback: toggle the generation-level flagged status (for backward compatibility)
      console.log(`[Admin] Flagging entire generation ${id} (no videoIndex provided)`);
      const updatedGeneration = await VideoGeneration.updateGeneration(id, {
        flagged: !generation.flagged
      });
      
      res.json({
        success: true,
        generation: updatedGeneration
      });
    }
  } catch (error) {
    console.error('Error flagging video:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = { 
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
};