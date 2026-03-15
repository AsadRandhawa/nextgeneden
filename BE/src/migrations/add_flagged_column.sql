-- Add flagged column to video_generations table
-- Date: 2025-09-02

-- Add flagged column with default value false
ALTER TABLE video_generations ADD COLUMN IF NOT EXISTS flagged BOOLEAN DEFAULT FALSE;

-- Update existing records to have flagged = false
UPDATE video_generations SET flagged = FALSE WHERE flagged IS NULL;

-- Add comment to document the column
COMMENT ON COLUMN video_generations.flagged IS 'Flag to mark videos for review or attention';

-- Verify the column was added
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'video_generations' 
AND column_name = 'flagged';
