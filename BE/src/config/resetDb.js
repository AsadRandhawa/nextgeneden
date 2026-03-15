const { pool } = require('./database');

const resetDatabase = async () => {
  try {
    console.log('Resetting database...');
    
    // Drop all tables
    console.log('Dropping existing tables...');
    await pool.query(`
      DROP TABLE IF EXISTS video_generations CASCADE;
      DROP TABLE IF EXISTS system_prompts CASCADE;
      DROP TABLE IF EXISTS prompts CASCADE;
      DROP TABLE IF EXISTS sessions CASCADE;
      DROP TABLE IF EXISTS access_codes CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
    `);
    
    console.log('Database reset completed successfully!');
  } catch (error) {
    console.error('Error resetting database:', error);
    throw error;
  }
};

// Run reset if this file is executed directly
if (require.main === module) {
  resetDatabase()
    .then(() => {
      console.log('Database reset complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database reset failed:', error);
      process.exit(1);
    });
}

module.exports = { resetDatabase }; 