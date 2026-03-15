const { pool } = require('./database');

const initializeDatabase = async () => {
  let client;
  try {
    console.log('Initializing database connection...');
    
    // Test database connection only
    client = await pool.connect();
    console.log('Database connection successful');
    
    console.log('Database connection initialized successfully!');
  } catch (error) {
    console.error('Error initializing database connection:', error);
    throw error;
  } finally {
    if (client) {
      client.release();
    }
  }
};

// Run initialization and graceful shutdown only if executed directly
if (require.main === module) {
  // Add graceful shutdown handling
  process.on('SIGINT', async () => {
    try {
      await pool.end();
      console.log('Database pool has ended');
      process.exit(0);
    } catch (err) {
      console.error('Error during pool shutdown', err);
      process.exit(1);
    }
  });

  initializeDatabase()
    .then(() => {
      console.log('Database setup complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database setup failed:', error);
      process.exit(1);
    });
}

module.exports = { initializeDatabase };