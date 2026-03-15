-- Migration to enhance system_prompts table with Wilson Lower Bound ranking and version management
-- Run this migration to add missing functionality for System Prompt Management

-- Add new columns to system_prompts table
ALTER TABLE system_prompts 
ADD COLUMN IF NOT EXISTS author_initials VARCHAR(10),
ADD COLUMN IF NOT EXISTS trials INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS comment_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS positive_ratings INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS neutral_ratings INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS negative_ratings INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS wilson_lower_bound DECIMAL(10,4) DEFAULT 0.0000,
ADD COLUMN IF NOT EXISTS total_uses INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS usage_percentage DECIMAL(5,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS is_readonly BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS parent_id INTEGER REFERENCES system_prompts(id),
ADD COLUMN IF NOT EXISTS can_delete BOOLEAN DEFAULT TRUE;

-- Create index for ranking queries
CREATE INDEX IF NOT EXISTS idx_system_prompts_ranking ON system_prompts (wilson_lower_bound DESC, total_uses DESC);

-- Create index for version management
CREATE INDEX IF NOT EXISTS idx_system_prompts_name_version ON system_prompts (name, version DESC);

-- Create table for system prompt ratings
CREATE TABLE IF NOT EXISTS system_prompt_ratings (
    id SERIAL PRIMARY KEY,
    system_prompt_id INTEGER REFERENCES system_prompts(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating IN (1, 2, 3)), -- 1=positive, 2=neutral, 3=negative
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(system_prompt_id, user_id)
);

-- Create table for system prompt usage tracking
CREATE TABLE IF NOT EXISTS system_prompt_usage (
    id SERIAL PRIMARY KEY,
    system_prompt_id INTEGER REFERENCES system_prompts(id) ON DELETE CASCADE,
    video_generation_id INTEGER REFERENCES video_generations(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create function to calculate Wilson Lower Bound
-- Follows exact specification: weighted approach using raw proportion
CREATE OR REPLACE FUNCTION calculate_wilson_lower_bound(
    positive_count INTEGER,
    neutral_count INTEGER,
    negative_count INTEGER
) RETURNS DECIMAL AS $$
DECLARE
    total_ratings INTEGER;
    weighted_positives DECIMAL;
    p_hat DECIMAL;
    z_score DECIMAL := 1.96; -- 95% confidence interval
    denominator DECIMAL;
    wilson_lower DECIMAL;
BEGIN
    total_ratings := positive_count + neutral_count + negative_count;
    
    IF total_ratings = 0 THEN
        RETURN 0.0000;
    END IF;
    
    -- Weighted approach: positive=1, neutral=0.5, negative=0
    weighted_positives := positive_count * 1.0 + neutral_count * 0.5;
    p_hat := weighted_positives / total_ratings;
    
    denominator := 1 + (z_score * z_score) / total_ratings;
    
    -- Wilson Lower Bound formula (95% confidence)
    wilson_lower := (p_hat + (z_score * z_score) / (2 * total_ratings) - 
                    z_score * SQRT((p_hat * (1 - p_hat) + (z_score * z_score) / (4 * total_ratings)) / total_ratings)) / denominator;
    
    RETURN GREATEST(0.0000, LEAST(1.0000, wilson_lower));
END;
$$ LANGUAGE plpgsql;

-- Create function to update system prompt statistics
CREATE OR REPLACE FUNCTION update_system_prompt_stats(prompt_id INTEGER) RETURNS VOID AS $$
DECLARE
    total_ratings INTEGER;
    neutral_ratings INTEGER;
    negative_ratings INTEGER;
    total_uses INTEGER;
    usage_count INTEGER;
    usage_pct DECIMAL;
BEGIN
    -- Calculate rating statistics
    SELECT 
        COALESCE(SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END), 0),
        COUNT(*)
    INTO 
        total_ratings,
        neutral_ratings,
        negative_ratings,
        total_uses
    FROM system_prompt_ratings 
    WHERE system_prompt_id = prompt_id;
    
    -- Calculate total uses across all prompts for percentage
    SELECT COUNT(*) INTO usage_count FROM system_prompt_usage WHERE system_prompt_id = prompt_id;
    
    -- Calculate usage percentage
    SELECT 
        CASE 
            WHEN (SELECT COUNT(*) FROM system_prompt_usage) > 0 
            THEN (usage_count::DECIMAL / (SELECT COUNT(*) FROM system_prompt_usage) * 100)
            ELSE 0 
        END INTO usage_pct;
    
    -- Update system prompt with new statistics
    UPDATE system_prompts 
    SET 
        positive_ratings = total_ratings,
        neutral_ratings = (SELECT COALESCE(SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END), 0) FROM system_prompt_ratings WHERE system_prompt_id = prompt_id),
        negative_ratings = (SELECT COALESCE(SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END), 0) FROM system_prompt_ratings WHERE system_prompt_id = prompt_id),
        wilson_lower_bound = calculate_wilson_lower_bound(
            total_ratings::INTEGER,
            (SELECT COALESCE(SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END), 0)::INTEGER FROM system_prompt_ratings WHERE system_prompt_id = prompt_id),
            (SELECT COALESCE(SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END), 0)::INTEGER FROM system_prompt_ratings WHERE system_prompt_id = prompt_id)
        ),
        total_uses = usage_count,
        usage_percentage = usage_pct,
        updated_at = NOW()
    WHERE id = prompt_id;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update stats when ratings change
CREATE OR REPLACE FUNCTION trigger_update_prompt_stats() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM update_system_prompt_stats(NEW.system_prompt_id);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        PERFORM update_system_prompt_stats(NEW.system_prompt_id);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM update_system_prompt_stats(OLD.system_prompt_id);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update stats when usage changes
CREATE OR REPLACE FUNCTION trigger_update_usage_stats() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM update_system_prompt_stats(NEW.system_prompt_id);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM update_system_prompt_stats(OLD.system_prompt_id);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create triggers
DROP TRIGGER IF EXISTS update_prompt_stats_trigger ON system_prompt_ratings;
CREATE TRIGGER update_prompt_stats_trigger
    AFTER INSERT OR UPDATE OR DELETE ON system_prompt_ratings
    FOR EACH ROW EXECUTE FUNCTION trigger_update_prompt_stats();

DROP TRIGGER IF EXISTS update_usage_stats_trigger ON system_prompt_usage;
CREATE TRIGGER update_usage_stats_trigger
    AFTER INSERT OR DELETE ON system_prompt_usage
    FOR EACH ROW EXECUTE FUNCTION trigger_update_usage_stats();

-- Update existing system prompts with default values
UPDATE system_prompts 
SET 
    author_initials = 'DW',
    trials = 0,
    comment_count = 0,
    positive_ratings = 0,
    neutral_ratings = 0,
    negative_ratings = 0,
    wilson_lower_bound = 0.0000,
    total_uses = 0,
    usage_percentage = 0.00,
    is_readonly = FALSE,
    can_delete = TRUE
WHERE author_initials IS NULL;

-- Add comment to track migration
COMMENT ON TABLE system_prompts IS 'Enhanced system prompts table with Wilson Lower Bound ranking and version management';
COMMENT ON COLUMN system_prompts.wilson_lower_bound IS 'Wilson Lower Bound score for ranking (0.0000 to 1.0000)';
COMMENT ON COLUMN system_prompts.usage_percentage IS 'Percentage of total system prompt uses';
COMMENT ON COLUMN system_prompts.is_readonly IS 'Whether this version is read-only after duplication';
COMMENT ON COLUMN system_prompts.can_delete IS 'Whether this prompt can be deleted (false if used in video generation)';
