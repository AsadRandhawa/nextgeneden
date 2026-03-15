const Session = require('../models/Session');
const { getAllActiveUsers } = require('../utils/userVerification');

const cleanupExpiredSessions = async () => {
  try {
    console.log('🔄 Starting safe session cleanup...');
    
    // Get user count before cleanup
    const usersBefore = await getAllActiveUsers();
    console.log(`📊 Users before cleanup: ${usersBefore.count}`);
    
    // Delete expired sessions using the safe method
    const deletedCount = await Session.deleteExpired();
    
    // Get user count after cleanup
    const usersAfter = await getAllActiveUsers();
    console.log(`📊 Users after cleanup: ${usersAfter.count}`);
    
    // Verify no users were deleted
    if (usersBefore.count !== usersAfter.count) {
      throw new Error(`CRITICAL: User count changed from ${usersBefore.count} to ${usersAfter.count} during cleanup!`);
    }
    
    console.log(`✅ Session cleanup completed successfully!`);
    console.log(`🗑️  Deleted ${deletedCount} expired sessions`);
    console.log(`👥 All ${usersAfter.count} users remain in database`);
    
    return {
      success: true,
      deletedSessions: deletedCount,
      usersRemaining: usersAfter.count,
      message: 'Session cleanup completed successfully without affecting users'
    };
  } catch (error) {
    console.error('❌ Session cleanup failed:', error);
    throw error;
  }
};

// Run cleanup if this file is executed directly
if (require.main === module) {
  cleanupExpiredSessions()
    .then((result) => {
      console.log('✅ Cleanup completed successfully:', result);
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Cleanup failed:', error);
      process.exit(1);
    });
}

module.exports = { cleanupExpiredSessions };
