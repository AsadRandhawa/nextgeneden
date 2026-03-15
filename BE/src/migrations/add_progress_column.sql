-- Migration: Add progress column to video_generations table
-- Date: 2024-01-XX

-- Add progress column to video_generations table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'progress') THEN
        ALTER TABLE video_generations ADD COLUMN progress INTEGER DEFAULT 0;
    END IF;
END $$;

-- Add error column to video_generations table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'video_generations' AND column_name = 'error') THEN
        ALTER TABLE video_generations ADD COLUMN error TEXT;
    END IF;
END $$;
