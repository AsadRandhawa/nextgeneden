-- Migration: Add missing columns to video_generations table
-- Date: 2024-01-XX
-- Description: Add rating and reference image columns that are referenced in the data export

-- Add rating columns
DO $$ 
BEGIN
    -- Add rating_value column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'rating_value') THEN
        ALTER TABLE video_generations ADD COLUMN rating_value DECIMAL(3,1) DEFAULT 4.0;
    END IF;
    
    -- Add rating_timestamp column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'rating_timestamp') THEN
        ALTER TABLE video_generations ADD COLUMN rating_timestamp TIMESTAMP;
    END IF;
    
    -- Add reference_image_used column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'reference_image_used') THEN
        ALTER TABLE video_generations ADD COLUMN reference_image_used BOOLEAN DEFAULT FALSE;
    END IF;
    
    -- Add include_reference_image column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'include_reference_image') THEN
        ALTER TABLE video_generations ADD COLUMN include_reference_image BOOLEAN DEFAULT FALSE;
    END IF;
    
    -- Add reference_image_model column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'reference_image_model') THEN
        ALTER TABLE video_generations ADD COLUMN reference_image_model VARCHAR(100);
    END IF;
END $$;

-- Create indexes for the new columns
CREATE INDEX IF NOT EXISTS idx_video_generations_rating_value ON video_generations(rating_value);
CREATE INDEX IF NOT EXISTS idx_video_generations_rating_timestamp ON video_generations(rating_timestamp);
CREATE INDEX IF NOT EXISTS idx_video_generations_reference_image_used ON video_generations(reference_image_used);

-- Update existing records to have default values
UPDATE video_generations 
SET rating_value = 4.0, 
    rating_timestamp = created_at,
    reference_image_used = FALSE,
    include_reference_image = FALSE
WHERE rating_value IS NULL OR rating_timestamp IS NULL;

-- Mark this migration as completed
INSERT INTO migrations (filename) 
VALUES ('add_missing_columns.sql') 
ON CONFLICT (filename) DO NOTHING;
