-- Add indexes for video_generations table to improve query performance
-- Date: 2025-09-02

-- Add index on created_at for ORDER BY performance
CREATE INDEX IF NOT EXISTS idx_video_generations_created_at ON video_generations(created_at DESC);

-- Add index on user_id for filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_user_id ON video_generations(user_id);

-- Add index on status for filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_status ON video_generations(status);

-- Add index on video_model for filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_video_model ON video_generations(video_model);

-- Add composite index for common filter combinations
CREATE INDEX IF NOT EXISTS idx_video_generations_user_status ON video_generations(user_id, status);

-- Add composite index for user and model filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_user_model ON video_generations(user_id, video_model);

-- Add comment explaining the indexes
COMMENT ON INDEX idx_video_generations_created_at IS 'Improves ORDER BY created_at DESC performance';
COMMENT ON INDEX idx_video_generations_user_id IS 'Improves user_id filtering performance';
COMMENT ON INDEX idx_video_generations_status IS 'Improves status filtering performance';
COMMENT ON INDEX idx_video_generations_video_model IS 'Improves video_model filtering performance';
COMMENT ON INDEX idx_video_generations_user_status IS 'Improves combined user_id and status filtering';
COMMENT ON INDEX idx_video_generations_user_model IS 'Improves combined user_id and video_model filtering';
