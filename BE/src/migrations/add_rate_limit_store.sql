-- Migration to add rate limit store table for persistent rate limiting
-- This ensures rate limiting persists across server restarts

-- Create rate limit store table
CREATE TABLE IF NOT EXISTS rate_limit_store (
    key VARCHAR(255) PRIMARY KEY,
    attempts INTEGER DEFAULT 1,
    reset_time BIGINT NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
);

-- Create index for cleanup queries
CREATE INDEX IF NOT EXISTS idx_rate_limit_store_reset_time ON rate_limit_store (reset_time);

-- Add comment to track migration
COMMENT ON TABLE rate_limit_store IS 'Persistent store for rate limiting to survive server restarts';
