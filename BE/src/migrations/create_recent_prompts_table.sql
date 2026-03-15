-- Create recent_prompts table for managing recent prompts independently
CREATE TABLE IF NOT EXISTS recent_prompts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_prompt TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_recent_prompts_user_id ON recent_prompts(user_id);
CREATE INDEX IF NOT EXISTS idx_recent_prompts_created_at ON recent_prompts(created_at);

-- Add comment
COMMENT ON TABLE recent_prompts IS 'Stores recent prompts for users independently from video generations';
