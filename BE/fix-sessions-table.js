const { pool } = require('./src/config/database');

const fixSessionsTable = async () => {
  let client;
  try {
    console.log('🔧 Fixing sessions table...');
    
    client = await pool.connect();
    
    // First, let's see what columns currently exist
    const columnsResult = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'sessions'
      ORDER BY ordinal_position
    `);
    
    console.log('Current sessions table columns:');
    columnsResult.rows.forEach(row => {
      console.log(`  - ${row.column_name} (${row.data_type}, nullable: ${row.is_nullable})`);
    });
    
    // Check if token_hash column exists
    const hasTokenHash = columnsResult.rows.some(row => row.column_name === 'token_hash');
    const hasToken = columnsResult.rows.some(row => row.column_name === 'token');
    
    if (hasTokenHash && !hasToken) {
      console.log('🔄 Found token_hash column but no token column. Adding token column...');
      
      // Add the token column
      await client.query(`
        ALTER TABLE sessions 
        ADD COLUMN token VARCHAR(500)
      `);
      
      console.log('✅ Token column added successfully!');
    } else if (!hasTokenHash && !hasToken) {
      console.log('❌ Neither token_hash nor token column exists. Adding token column...');
      
      // Add the token column
      await client.query(`
        ALTER TABLE sessions 
        ADD COLUMN token VARCHAR(500) UNIQUE
      `);
      
      console.log('✅ Token column added successfully!');
    } else if (hasToken) {
      console.log('✅ Token column already exists');
    }
    
    // Check if updated_at column exists
    const hasUpdatedAt = columnsResult.rows.some(row => row.column_name === 'updated_at');
    
    if (!hasUpdatedAt) {
      console.log('❌ Updated_at column missing. Adding it...');
      
      // Add the updated_at column
      await client.query(`
        ALTER TABLE sessions 
        ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      `);
      
      console.log('✅ Updated_at column added successfully!');
    } else {
      console.log('✅ Updated_at column already exists');
    }
    
    // If token_hash exists and has NOT NULL constraint, we need to handle it
    if (hasTokenHash) {
      console.log('⚠️  Found token_hash column with NOT NULL constraint. This might cause issues.');
      console.log('💡 Consider dropping the token_hash column if it\'s not being used.');
      
      // Check if token_hash column is actually being used
      const tokenHashUsage = await client.query(`
        SELECT COUNT(*) as count FROM sessions WHERE token_hash IS NOT NULL
      `);
      
      if (parseInt(tokenHashUsage.rows[0].count) === 0) {
        console.log('🗑️  token_hash column is empty. Dropping it to avoid conflicts...');
        
        // Drop the token_hash column
        await client.query(`
          ALTER TABLE sessions DROP COLUMN token_hash
        `);
        
        console.log('✅ token_hash column dropped successfully!');
      } else {
        console.log('⚠️  token_hash column contains data. Manual intervention may be needed.');
      }
    }
    
    console.log('🎉 Sessions table fixed successfully!');
    
  } catch (error) {
    console.error('❌ Error fixing sessions table:', error.message);
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
};

fixSessionsTable();
