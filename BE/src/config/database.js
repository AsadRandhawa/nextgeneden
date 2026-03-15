const { Pool } = require('pg');
require('dotenv').config();

// Determine SSL configuration
const shouldUseSSL = (process.env.DB_SSL || '').toLowerCase() === 'true' || process.env.NODE_ENV === 'production';
const sslConfig = shouldUseSSL ? { rejectUnauthorized: false } : false;

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  max: 10, // Reduced max connections to prevent overwhelming the database
  min: 2, // Reduced minimum connections
  idleTimeoutMillis: 300000, // Increased idle timeout to 5 minutes
  connectionTimeoutMillis: 60000, // Increased connection timeout to 1 minute
  statement_timeout: 180000, // Increased statement timeout to 3 minutes
  // Add connection pool optimization
  acquireTimeoutMillis: 30000, // Wait up to 30 seconds for a connection
  reapIntervalMillis: 10000, // Check for dead connections every 10 seconds
  // Add query timeout settings
  application_name: 'PromptEngine_BE',
  // SSL can be forced via DB_SSL=true for providers requiring SSL (Railway/Neon/etc)
  ssl: sslConfig,
  // Add keep-alive settings
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

// Add event handlers for the pool
pool.on('connect', (client) => {
  console.log('Database pool connected');
  // Set session-level timeouts for each new connection
  client.query('SET statement_timeout = 180000');
  client.query('SET work_mem = 262144'); // 256MB in kilobytes (256 * 1024)
  client.query('SET temp_buffers = 65536'); // 64MB in kilobytes (64 * 1024)
  client.query('SET tcp_keepalives_idle = 600');
  client.query('SET tcp_keepalives_interval = 30');
  client.query('SET tcp_keepalives_count = 3');
});

pool.on('error', (err, client) => {
  console.error('Unexpected error on idle client', err);
  // Don't end the pool on individual client errors
  if (client) {
    client.release();
  }
});

// Add connection health check
pool.on('acquire', (client) => {
  console.log('Client acquired from pool');
});

pool.on('release', (client) => {
  console.log('Client released back to pool');
});

// Add pool-level error handling
pool.on('remove', (client) => {
  console.log('Client removed from pool');
});

// Export both pool and a query helper
module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  getClient: () => pool.connect()
};