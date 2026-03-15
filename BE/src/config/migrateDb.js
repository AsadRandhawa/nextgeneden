const { pool } = require('./database');
const fs = require('fs');
const path = require('path');

const migrateDatabase = async () => {
  try {
    console.log('Starting database migration...');
    
    // Create migrations table if it doesn't exist
    await createMigrationsTable();
    
    // Read the initialization file first
    const initPath = path.join(__dirname, 'init.sql');
    const initSql = fs.readFileSync(initPath, 'utf8');
    
    // First create the tables (only if they don't exist)
    try {
      await pool.query('BEGIN');
      
      // Create tables (extract and run table creation statements)
      const tableStatements = initSql.match(/CREATE TABLE[^;]+;/g) || [];
      for (const statement of tableStatements) {
        try {
          await pool.query(statement);
        } catch (error) {
          // Table might already exist, that's okay
          if (!error.message.includes('already exists')) {
            throw error;
          }
        }
      }
      
      // Create indexes (extract and run index creation statements)
      const indexStatements = initSql.match(/CREATE INDEX[^;]+;/g) || [];
      for (const statement of indexStatements) {
        try {
          await pool.query(statement);
        } catch (error) {
          // Index might already exist, that's okay
          if (!error.message.includes('already exists')) {
            throw error;
          }
        }
      }
      
      await pool.query('COMMIT');
    } catch (error) {
      await pool.query('ROLLBACK');
      console.error('Failed during initialization');
      throw error;
    }
    
    // Read and execute additional migrations
    const migrationsDir = path.join(__dirname, '..', 'migrations');
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();
    
    for (const migrationFile of migrationFiles) {
      // Check if migration has already been run
      const hasRun = await checkMigrationStatus(migrationFile);
      
      if (!hasRun) {
        console.log(`Applying migration: ${migrationFile}`);
        const migration = fs.readFileSync(path.join(migrationsDir, migrationFile), 'utf8');
        
        try {
          await pool.query('BEGIN');
          await pool.query(migration);
          
          // Mark migration as completed
          await markMigrationComplete(migrationFile);
          
          await pool.query('COMMIT');
          console.log(`✅ Migration ${migrationFile} completed successfully`);
        } catch (error) {
          await pool.query('ROLLBACK');
          console.error(`❌ Failed migration: ${migrationFile}`, error.message);
          throw error;
        }
      } else {
        console.log(`⏭️  Migration ${migrationFile} already applied, skipping`);
      }
    }
    
    console.log('Database migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
};

// Create migrations table to track which migrations have been run
const createMigrationsTable = async () => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;
  
  try {
    await pool.query(createTableQuery);
  } catch (error) {
    console.error('Error creating migrations table:', error);
    throw error;
  }
};

// Check if a migration has already been run
const checkMigrationStatus = async (filename) => {
  try {
    const result = await pool.query(
      'SELECT COUNT(*) as count FROM migrations WHERE filename = $1',
      [filename]
    );
    return parseInt(result.rows[0].count) > 0;
  } catch (error) {
    console.error('Error checking migration status:', error);
    return false;
  }
};

// Mark a migration as completed
const markMigrationComplete = async (filename) => {
  try {
    await pool.query(
      'INSERT INTO migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING',
      [filename]
    );
  } catch (error) {
    console.error('Error marking migration complete:', error);
    throw error;
  }
};

// Run migration if this file is executed directly
if (require.main === module) {
  migrateDatabase()
    .then(() => {
      console.log('Migration completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = { migrateDatabase };