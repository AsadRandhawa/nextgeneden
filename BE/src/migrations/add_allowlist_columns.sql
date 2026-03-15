-- Add allowlist columns to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS allowed_image_models JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS allowed_video_models JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS allowed_system_prompts JSONB DEFAULT '[]'::jsonb;

-- Update existing users to have default allowlists (all models allowed)
UPDATE users 
SET 
  allowed_image_models = '["All"]'::jsonb,
  allowed_video_models = '["All"]'::jsonb,
  allowed_system_prompts = '["All"]'::jsonb
WHERE allowed_image_models IS NULL 
   OR allowed_video_models IS NULL 
   OR allowed_system_prompts IS NULL;
