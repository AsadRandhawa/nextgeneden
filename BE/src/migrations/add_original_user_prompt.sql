-- Add original_user_prompt field to store the original user input
-- This field will always contain the original user input, separate from user_prompt which might contain refined prompts

ALTER TABLE video_generations 
ADD COLUMN original_user_prompt TEXT;

-- Update existing records to copy user_prompt to original_user_prompt
-- This is a temporary fix for existing data
UPDATE video_generations 
SET original_user_prompt = user_prompt 
WHERE original_user_prompt IS NULL;
