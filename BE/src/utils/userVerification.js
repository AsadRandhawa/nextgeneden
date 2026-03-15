const db = require('../config/database');

/**
 * Utility functions to verify user persistence and session management
 */

// Check if a user exists in the database
const verifyUserExists = async (userId) => {
  try {
    const query = 'SELECT id, name, email, status FROM users WHERE id = $1';
    const result = await db.query(query, [userId]);
    
    if (result.rows.length === 0) {
      return {
        exists: false,
        message: 'User not found in database'
      };
    }
    
    return {
      exists: true,
      user: result.rows[0],
      message: 'User found and active'
    };
  } catch (error) {
    console.error('Error verifying user:', error);
    return {
      exists: false,
      error: error.message
    };
  }
};

// Get all active users
const getAllActiveUsers = async () => {
  try {
    const query = `
      SELECT 
        u.id, u.name, u.email, u.status, u.date_added,
        COUNT(s.id) as active_sessions
      FROM users u
      LEFT JOIN sessions s ON u.id = s.user_id AND s.expires_at > NOW()
      WHERE u.status = 'active'
      GROUP BY u.id, u.name, u.email, u.status, u.date_added
      ORDER BY u.date_added DESC
    `;
    
    const result = await db.query(query);
    return {
      success: true,
      users: result.rows,
      count: result.rows.length
    };
  } catch (error) {
    console.error('Error getting active users:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Check user's session status
const getUserSessionStatus = async (userId) => {
  try {
    const query = `
      SELECT 
        s.id, s.token, s.expires_at, s.created_at,
        u.id as user_id, u.name, u.email
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.user_id = $1 AND s.expires_at > NOW()
      ORDER BY s.created_at DESC
    `;
    
    const result = await db.query(query, [userId]);
    
    return {
      success: true,
      activeSessions: result.rows,
      sessionCount: result.rows.length
    };
  } catch (error) {
    console.error('Error getting user session status:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Monitor user persistence over time
const monitorUserPersistence = async (userId, intervalMinutes = 30) => {
  console.log(`Starting user persistence monitoring for user ${userId}`);
  
  const checkUser = async () => {
    const userStatus = await verifyUserExists(userId);
    const sessionStatus = await getUserSessionStatus(userId);
    
    console.log(`[${new Date().toISOString()}] User ${userId} status:`, {
      exists: userStatus.exists,
      activeSessions: sessionStatus.sessionCount,
      message: userStatus.message
    });
    
    if (!userStatus.exists) {
      console.error(`⚠️  WARNING: User ${userId} no longer exists in database!`);
    }
  };
  
  // Check immediately
  await checkUser();
  
  // Set up periodic checking
  const interval = setInterval(checkUser, intervalMinutes * 60 * 1000);
  
  return {
    stop: () => clearInterval(interval)
  };
};

// Get session statistics
const getSessionStats = async () => {
  try {
    const activeSessionsQuery = 'SELECT COUNT(*) as count FROM sessions WHERE expires_at > NOW()';
    const expiredSessionsQuery = 'SELECT COUNT(*) as count FROM sessions WHERE expires_at < NOW()';
    const totalUsersQuery = 'SELECT COUNT(*) as count FROM users WHERE status = \'active\'';
    
    const [activeSessions, expiredSessions, totalUsers] = await Promise.all([
      db.query(activeSessionsQuery),
      db.query(expiredSessionsQuery),
      db.query(totalUsersQuery)
    ]);
    
    return {
      success: true,
      stats: {
        activeSessions: parseInt(activeSessions.rows[0].count),
        expiredSessions: parseInt(expiredSessions.rows[0].count),
        totalActiveUsers: parseInt(totalUsers.rows[0].count)
      }
    };
  } catch (error) {
    console.error('Error getting session stats:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Verify that session expiration doesn't affect user data
const verifySessionExpirationSafety = async () => {
  try {
    console.log('🔍 Verifying session expiration safety...');
    
    // Get all users before session cleanup
    const usersBefore = await getAllActiveUsers();
    console.log(`Users before cleanup: ${usersBefore.count}`);
    
    // Clean up expired sessions
    const cleanupQuery = 'DELETE FROM sessions WHERE expires_at < NOW()';
    await db.query(cleanupQuery);
    console.log('✅ Expired sessions cleaned up');
    
    // Get all users after session cleanup
    const usersAfter = await getAllActiveUsers();
    console.log(`Users after cleanup: ${usersAfter.count}`);
    
    if (usersBefore.count === usersAfter.count) {
      console.log('✅ SUCCESS: Session cleanup did not affect user data');
      return {
        success: true,
        message: 'Session expiration is safe - no users were deleted'
      };
    } else {
      console.error('❌ ERROR: User count changed after session cleanup!');
      return {
        success: false,
        message: 'Session cleanup affected user data - this should not happen'
      };
    }
  } catch (error) {
    console.error('Error in session expiration safety check:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

module.exports = {
  verifyUserExists,
  getAllActiveUsers,
  getUserSessionStatus,
  monitorUserPersistence,
  getSessionStats,
  verifySessionExpirationSafety
};
