-- Add performance indexes for data export queries
-- This migration adds indexes to improve query performance

-- Index on video_generations.created_at for date filtering and ordering
CREATE INDEX IF NOT EXISTS idx_video_generations_created_at ON video_generations(created_at);

-- Index on video_generations.user_id for user filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_user_id ON video_generations(user_id);

-- Index on video_generations.rating_value for rating filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_rating_value ON video_generations(rating_value);

-- Index on video_generations.video_model for model filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_video_model ON video_generations(video_model);

-- Index on users.author for author filtering
CREATE INDEX IF NOT EXISTS idx_users_author ON users(author);

-- Composite index for common query patterns
CREATE INDEX IF NOT EXISTS idx_video_generations_created_rating ON video_generations(created_at DESC, rating_value DESC);

-- Index on video_generations.system_prompt for system prompt filtering
CREATE INDEX IF NOT EXISTS idx_video_generations_system_prompt ON video_generations(system_prompt) WHERE system_prompt IS NOT NULL;

-- Index on video_generations.selected_llms for LLM filtering (GIN index for JSONB)
CREATE INDEX IF NOT EXISTS idx_video_generations_selected_llms ON video_generations USING GIN (selected_llms);

-- Index on video_generations.tags for tag filtering (GIN index for JSONB)
CREATE INDEX IF NOT EXISTS idx_video_generations_tags ON video_generations USING GIN (tags);

-- Index on video_generations.refined_prompts for LLM filtering (GIN index for JSONB)
CREATE INDEX IF NOT EXISTS idx_video_generations_refined_prompts ON video_generations USING GIN (refined_prompts);

-- Update table statistics for better query planning
ANALYZE video_generations;
ANALYZE users;


