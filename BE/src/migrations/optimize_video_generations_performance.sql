-- Migration: Optimize video_generations table performance
-- This migration adds composite indexes and optimizes the table structure
-- to prevent query timeouts and improve performance

-- Add composite indexes for common query patterns
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_user_status_created 
ON video_generations(user_id, status, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_model_status_created 
ON video_generations(video_model, status, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_user_model_created 
ON video_generations(user_id, video_model, created_at DESC);

-- Add partial indexes for common status values to improve filtering
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_status_completed 
ON video_generations(created_at DESC) WHERE status = 'completed';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_status_pending 
ON video_generations(created_at DESC) WHERE status = 'pending';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_status_failed 
ON video_generations(created_at DESC) WHERE status = 'failed';

-- Add index for flagged items (admin filtering)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_video_generations_flagged_created 
ON video_generations(flagged, created_at DESC);

-- Optimize the table by updating statistics
ANALYZE video_generations;

-- Add comment to document the optimization
COMMENT ON TABLE video_generations IS 'Optimized for admin queries with composite indexes on common filter combinations';
