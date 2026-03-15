const fs = require('fs');
const path = require('path');
const { pool } = require('./src/config/database');

async function runMigration() {
  try {
    console.log('Reading migration file...');
    const migrationPath = path.join(__dirname, 'src/migrations/complete_database_setup.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('Executing migration...');
    const result = await pool.query(migrationSQL);
    
    console.log('Migration completed successfully!');
    console.log('Result:', result);
    
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

runMigration();
