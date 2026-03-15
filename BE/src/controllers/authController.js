const AccessCode = require('../models/AccessCode');
const Session = require('../models/Session');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { store } = require('../middleware/rateLimiter');

const verifyAccessCode = async (req, res) => {
  console.log('🔐 AUTH CONTROLLER - verifyAccessCode called');
  console.log('🔐 AUTH CONTROLLER - Request IP:', req.ip);
  console.log('🔐 AUTH CONTROLLER - Request body:', req.body);
  
  try {
    const { code } = req.body;
    
    // Check if it's the admin code
    if (code === process.env.ADMIN_ACCESS_CODE) {
      // Check if admin user exists by email first, then by ID
      let adminUser = await User.findByEmail('admin@example.com');
      if (!adminUser) {
        // Try to find by ID as fallback
        adminUser = await User.findById(1);
      }
      
      if (!adminUser) {
        // Only create if no admin user exists
        adminUser = await User.create({
          name: 'Admin User',
          email: 'admin@example.com',
          accessType: 'admin',
          adminFlag: '1',
          status: 'active'
        });
      }

      const token = jwt.sign(
        { 
          userId: adminUser.id, 
          email: adminUser.email,
          isAdmin: true 
        },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }  // Extended to 24 hours for inactivity-based timeout
      );
      
      // Create server-side session for admin
      await Session.create(adminUser.id, token);
      
      // Successful login clears rate-limit for this requester
      try { await store.resetKey(req.ip); } catch {}

      return res.json({
        success: true,
        isAdmin: true,
        userId: adminUser.id,
        user: {
          id: adminUser.id,
          name: adminUser.name,
          email: adminUser.email,
          isAdmin: true,
          accessType: 'admin'
        },
        token
      });
    }

    // Check regular access code
    console.log('Verifying regular access code:', code);
    const accessCodeResult = await AccessCode.verify(code);
    console.log('Access code verification result:', accessCodeResult);

    // Handle specific error cases
    if (!accessCodeResult) {
      return res.status(401).json({ 
        error: 'ACCESS_CODE_NOT_FOUND',
        message: 'Invalid access code' 
      });
    }

    if (accessCodeResult.error) {
      const errorMessages = {
        'INACTIVE_CODE': 'This access code is no longer active',
        'EXPIRED_CODE': 'This access code has expired'
      };
      
      return res.status(401).json({ 
        error: accessCodeResult.error,
        message: errorMessages[accessCodeResult.error] 
      });
    }

    // Generate tokens
    const accessToken = jwt.sign(
      { 
        userId: accessCodeResult.user_id, 
        email: accessCodeResult.email,
        accessType: accessCodeResult.access_type,
        isAdmin: accessCodeResult.admin_flag === "1"
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    const refreshToken = jwt.sign(
      { userId: accessCodeResult.user_id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Create server-side session
    await Session.create(accessCodeResult.user_id, accessToken);

    // Successful login clears rate-limit for this requester
    try { await store.resetKey(req.ip); } catch {}

    res.json({
      success: true,
      isAdmin: false,
      userId: accessCodeResult.user_id,
      user: {
        id: accessCodeResult.user_id,
        name: accessCodeResult.name,
        email: accessCodeResult.email,
        author: accessCodeResult.author,
        country: accessCodeResult.country,
        accessType: accessCodeResult.access_type,
        imageModel: accessCodeResult.image_model,
        videoModel: accessCodeResult.video_model,
        systemPrompt: accessCodeResult.system_prompt,
        genLimit: accessCodeResult.gen_limit,
        adminFlag: accessCodeResult.admin_flag,
        allowedImageModels: accessCodeResult.allowed_image_models || [],
        allowedVideoModels: accessCodeResult.allowed_video_models || [],
        allowedSystemPrompts: accessCodeResult.allowed_system_prompts || [],
        isAdmin: accessCodeResult.admin_flag === "1",
        status: accessCodeResult.status,
        userPin: accessCodeResult.user_pin
      },
      token: accessToken,
      refreshToken
    });
  } catch (error) {
    console.error('Error verifying access code:', error);
    res.status(500).json({ 
      error: 'SERVER_ERROR',
      message: 'An internal server error occurred' 
    });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    // The user data is already attached by the auth middleware
    const user = req.user;
    
    // Fetch full user data including allowlists from database
    const fullUserData = await User.findById(user.userId);
    
    
    if (!fullUserData) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({
      success: true,
      user: {
        id: fullUserData.id,
        name: fullUserData.name,
        email: fullUserData.email,
        author: fullUserData.author,
        country: fullUserData.country,
        accessType: fullUserData.access_type,
        imageModel: fullUserData.image_model,
        videoModel: fullUserData.video_model,
        systemPrompt: fullUserData.system_prompt,
        genLimit: fullUserData.gen_limit,
        adminFlag: fullUserData.admin_flag,
        allowedImageModels: fullUserData.allowed_image_models || [],
        allowedVideoModels: fullUserData.allowed_video_models || [],
        allowedSystemPrompts: fullUserData.allowed_system_prompts || [],
        isAdmin: fullUserData.admin_flag === "1",
        status: fullUserData.status,
        userPin: fullUserData.user_pin
      }
    });
  } catch (error) {
    console.error('Error getting current user:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const logout = async (req, res) => {
  try {
    const token = req.headers['authorization']?.split(' ')[1];
    if (token) {
      await Session.delete(token);
    }
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Error during logout:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const extendSession = async (req, res) => {
  try {
    console.log('=== Extend Session Endpoint Called ===');
    const token = req.headers['authorization']?.split(' ')[1];
    console.log('Token provided:', token ? 'Yes' : 'No');
    
    if (!token) {
      console.log('No token provided, returning 401');
      return res.status(401).json({ error: 'No token provided' });
    }

    // Generate new token with extended expiration (5 minutes only)
    console.log('Verifying token...');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Token decoded successfully, user ID:', decoded.userId);
    
    const newToken = jwt.sign(
      {
        userId: decoded.userId,
        email: decoded.email,
        accessType: decoded.accessType,
        isAdmin: decoded.isAdmin
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }  // 24 hours for extension
    );
    console.log('New token generated with 24h expiration');

    // Update session in database with 24 hours expiration
    console.log('Updating session in database...');
    const updatedSession = await Session.update(token, newToken);
    console.log('Session updated successfully:', updatedSession ? 'Yes' : 'No');

    console.log('Sending success response');
    res.json({
      success: true,
      token: newToken
    });
  } catch (error) {
    console.error('Error extending session:', error);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    });
    res.status(500).json({ error: 'Server error' });
  }
};

const checkSessionStatus = async (req, res) => {
  try {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const session = await Session.findByToken(token);
    if (!session) {
      return res.status(401).json({ error: 'Session not found' });
    }

    const timeRemaining = new Date(session.expires_at) - new Date();
    const minutesRemaining = Math.max(0, Math.floor(timeRemaining / (1000 * 60)));

    res.json({
      success: true,
      active: timeRemaining > 0,
      minutesRemaining,
      warningThreshold: minutesRemaining <= 5
    });
  } catch (error) {
    console.error('Error checking session status:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { verifyAccessCode, getCurrentUser, logout, extendSession, checkSessionStatus };