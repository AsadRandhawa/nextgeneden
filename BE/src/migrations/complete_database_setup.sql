-- Complete Database Setup Migration
-- This file contains all database migrations in the correct order
-- Run this file manually when you need to set up or update the database
-- Date: 2024-01-XX
-- Description: Complete database setup including all tables, columns, and indexes

-- =====================================================
-- 1. CREATE MIGRATIONS TRACKING TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS migrations (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) UNIQUE NOT NULL,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ensure foreign keys have correct ON DELETE semantics
-- Moved FK adjustments to after table creation with conditional guards (see section after table definitions)

-- =====================================================
-- 2. CREATE USERS TABLE (Base structure)
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ensure password_hash is nullable in case of legacy NOT NULL constraint
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='users' AND column_name='password_hash'
    ) THEN
        PERFORM 1 FROM information_schema.columns 
        WHERE table_name='users' AND column_name='password_hash' AND is_nullable = 'NO';
        IF FOUND THEN
            ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
        END IF;
    END IF;
END $$;

-- Add missing columns to video_generations for data export
DO $$
BEGIN
    -- Only proceed if table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name='video_generations'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns WHERE table_name='video_generations' AND column_name='rating_value'
        ) THEN
            ALTER TABLE video_generations ADD COLUMN rating_value INTEGER;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns WHERE table_name='video_generations' AND column_name='rating_timestamp'
        ) THEN
            ALTER TABLE video_generations ADD COLUMN rating_timestamp TIMESTAMP;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns WHERE table_name='video_generations' AND column_name='reference_image_used'
        ) THEN
            ALTER TABLE video_generations ADD COLUMN reference_image_used BOOLEAN DEFAULT FALSE;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns WHERE table_name='video_generations' AND column_name='include_reference_image'
        ) THEN
            ALTER TABLE video_generations ADD COLUMN include_reference_image BOOLEAN DEFAULT FALSE;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns WHERE table_name='video_generations' AND column_name='reference_image_model'
        ) THEN
            ALTER TABLE video_generations ADD COLUMN reference_image_model VARCHAR(100);
        END IF;
    END IF;
END $$;

-- =====================================================
-- 3. ADD ALL USER TABLE COLUMNS (Safe version)
-- =====================================================
DO $$ 
BEGIN
    -- Add author column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'author') THEN
        ALTER TABLE users ADD COLUMN author VARCHAR(255);
    END IF;
    
    -- Add country column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'country') THEN
        ALTER TABLE users ADD COLUMN country VARCHAR(100);
    END IF;
    
    -- Add access_type column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'access_type') THEN
        ALTER TABLE users ADD COLUMN access_type VARCHAR(50) DEFAULT 'basic';
    END IF;
    
    -- Add image_model column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'image_model') THEN
        ALTER TABLE users ADD COLUMN image_model VARCHAR(100);
    END IF;
    
    -- Add video_model column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'video_model') THEN
        ALTER TABLE users ADD COLUMN video_model VARCHAR(100);
    END IF;
    
    -- Add system_prompt column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'system_prompt') THEN
        ALTER TABLE users ADD COLUMN system_prompt TEXT;
    END IF;
    
    -- Add gen_limit column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'gen_limit') THEN
        ALTER TABLE users ADD COLUMN gen_limit INTEGER;
    END IF;
    
    -- Add admin_flag column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'admin_flag') THEN
        ALTER TABLE users ADD COLUMN admin_flag VARCHAR(1) DEFAULT '0';
    END IF;
    
    -- Add status column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'status') THEN
        ALTER TABLE users ADD COLUMN status VARCHAR(50) DEFAULT 'active';
    END IF;
    
    -- Add user_pin column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'user_pin') THEN
        ALTER TABLE users ADD COLUMN user_pin VARCHAR(255);
    END IF;
    
    -- Add date_added column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'date_added') THEN
        ALTER TABLE users ADD COLUMN date_added TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    END IF;
    
    -- Add updated_at column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'updated_at') THEN
        ALTER TABLE users ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    END IF;
END $$;

-- Additional user columns to align with models and later migrations
DO $$
BEGIN
    -- Add name column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'name') THEN
        ALTER TABLE users ADD COLUMN name VARCHAR(255);
    END IF;

    -- Add access_level column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'access_level') THEN
        ALTER TABLE users ADD COLUMN access_level VARCHAR(50) DEFAULT 'basic';
    END IF;

    -- Add default_video_model column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'default_video_model') THEN
        ALTER TABLE users ADD COLUMN default_video_model VARCHAR(100) DEFAULT 'seedance-1.0';
    END IF;
END $$;

-- Allowlist columns on users
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS allowed_image_models JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS allowed_video_models JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS allowed_system_prompts JSONB DEFAULT '[]'::jsonb;

-- Initialize allowlist defaults if NULL
UPDATE users 
SET 
  allowed_image_models = COALESCE(allowed_image_models, '[]'::jsonb),
  allowed_video_models = COALESCE(allowed_video_models, '[]'::jsonb),
  allowed_system_prompts = COALESCE(allowed_system_prompts, '[]'::jsonb);

-- =====================================================
-- 4. CREATE ACCESS_CODES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS access_codes (
    id SERIAL PRIMARY KEY,
    code VARCHAR(255) UNIQUE NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    is_admin_code BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    is_used BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMP,
    last_used TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 5. CREATE SESSIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE RESTRICT,
    token VARCHAR(500) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 6. CREATE PROMPTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS prompts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    model VARCHAR(100),
    settings JSONB,
    status VARCHAR(50) DEFAULT 'pending',
    result_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 6b. CREATE RECENT_PROMPTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS recent_prompts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_prompt TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- 7. CREATE SYSTEM_PROMPTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS system_prompts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    version VARCHAR(20) DEFAULT '1.0',
    description TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    category VARCHAR(100) DEFAULT 'general',
    author_initials VARCHAR(10),
    trials INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    positive_ratings INTEGER DEFAULT 0,
    neutral_ratings INTEGER DEFAULT 0,
    negative_ratings INTEGER DEFAULT 0,
    wilson_lower_bound DECIMAL(10,4) DEFAULT 0.0000,
    total_uses INTEGER DEFAULT 0,
    usage_percentage DECIMAL(5,2) DEFAULT 0.00,
    is_readonly BOOLEAN DEFAULT FALSE,
    parent_id INTEGER,
    can_delete BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Clean up duplicate system prompts first (keep the first one, delete duplicates)
WITH duplicates AS (
    SELECT id, name, ROW_NUMBER() OVER (PARTITION BY name ORDER BY id) as rn
    FROM system_prompts
)
DELETE FROM system_prompts 
WHERE id IN (
    SELECT id FROM duplicates WHERE rn > 1
);

-- Add UNIQUE constraint on name column (if it doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'system_prompts_name_unique' 
        AND table_name = 'system_prompts'
    ) THEN
        ALTER TABLE system_prompts ADD CONSTRAINT system_prompts_name_unique UNIQUE (name);
    END IF;
END $$;

-- =====================================================
-- 8. CREATE IMAGE_GENERATIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS image_generations (
    id SERIAL PRIMARY KEY,
    prompt_id INTEGER REFERENCES prompts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    model VARCHAR(255) NOT NULL,
    selected_models JSONB,
    reference_image BOOLEAN DEFAULT FALSE,
    image_url TEXT,
    metadata JSONB,
    settings JSONB,
    status VARCHAR(50) DEFAULT 'completed',
    generated_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- 9. CREATE VIDEO_GENERATIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS video_generations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    user_prompt TEXT NOT NULL,
    original_user_prompt TEXT,
    system_prompt TEXT,
    video_model VARCHAR(100),
    selected_llms JSONB,
    reference_images JSONB,
    refined_prompts JSONB,
    status VARCHAR(50) DEFAULT 'pending',
    access_level VARCHAR(50) DEFAULT 'basic',
    generated_videos JSONB,
    comments TEXT,
    tags JSONB,
    flagged BOOLEAN DEFAULT FALSE,
    progress INTEGER DEFAULT 0,
    error TEXT,
    idempotency_key TEXT,
    system_prompt_id INTEGER REFERENCES system_prompts(id) ON DELETE SET NULL,
    rating_value INTEGER,
    rating_timestamp TIMESTAMP,
    reference_image_used BOOLEAN DEFAULT FALSE,
    include_reference_image BOOLEAN DEFAULT FALSE,
    reference_image_model VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 10. CREATE INDEXES
-- =====================================================
-- Users table indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_admin_flag ON users(admin_flag);

-- Access codes table indexes
CREATE INDEX IF NOT EXISTS idx_access_codes_code ON access_codes(code);
CREATE INDEX IF NOT EXISTS idx_access_codes_user_id ON access_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_access_codes_is_active ON access_codes(is_active);

-- Sessions table indexes
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- Prompts table indexes
CREATE INDEX IF NOT EXISTS idx_prompts_user_id ON prompts(user_id);
CREATE INDEX IF NOT EXISTS idx_prompts_type ON prompts(type);
CREATE INDEX IF NOT EXISTS idx_prompts_status ON prompts(status);
CREATE INDEX IF NOT EXISTS idx_prompts_created_at ON prompts(created_at);

-- System prompts table indexes
CREATE INDEX IF NOT EXISTS idx_system_prompts_name ON system_prompts(name);
CREATE INDEX IF NOT EXISTS idx_system_prompts_category ON system_prompts(category);
CREATE INDEX IF NOT EXISTS idx_system_prompts_is_default ON system_prompts(is_default);
CREATE INDEX IF NOT EXISTS idx_system_prompts_is_active ON system_prompts(is_active);
CREATE INDEX IF NOT EXISTS idx_system_prompts_ranking ON system_prompts (wilson_lower_bound DESC, total_uses DESC);
CREATE INDEX IF NOT EXISTS idx_system_prompts_name_version ON system_prompts (name, version DESC);

-- Image generations table indexes
CREATE INDEX IF NOT EXISTS idx_image_generations_user_id ON image_generations(user_id);
CREATE INDEX IF NOT EXISTS idx_image_generations_prompt_id ON image_generations(prompt_id);
CREATE INDEX IF NOT EXISTS idx_image_generations_created_at ON image_generations(created_at);
CREATE INDEX IF NOT EXISTS idx_image_generations_status ON image_generations(status);

-- Video generations table indexes
CREATE INDEX IF NOT EXISTS idx_video_generations_user_id ON video_generations(user_id);
CREATE INDEX IF NOT EXISTS idx_video_generations_status ON video_generations(status);
CREATE INDEX IF NOT EXISTS idx_video_generations_created_at ON video_generations(created_at);
CREATE INDEX IF NOT EXISTS idx_video_generations_video_model ON video_generations(video_model);
CREATE INDEX IF NOT EXISTS idx_video_generations_user_id_idem ON video_generations(user_id, idempotency_key);
CREATE INDEX IF NOT EXISTS idx_video_generations_system_prompt_id ON video_generations(system_prompt_id);

-- Partial UNIQUE index to prevent duplicate rows for same user/idempotency key
CREATE UNIQUE INDEX IF NOT EXISTS uniq_video_generations_user_id_idem
ON video_generations(user_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;

-- Recent prompts indexes
CREATE INDEX IF NOT EXISTS idx_recent_prompts_user_id ON recent_prompts(user_id);
CREATE INDEX IF NOT EXISTS idx_recent_prompts_created_at ON recent_prompts(created_at);

-- Additional indexes for data export performance
CREATE INDEX IF NOT EXISTS idx_recent_prompts_user_prompt ON recent_prompts(user_prompt);

-- =====================================================
-- 6c. ADD REFINED PROMPT COLUMNS TO RECENT_PROMPTS TABLE
-- =====================================================
-- Add refined_prompt column to store the refined version of the user prompt
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='recent_prompts' AND column_name='refined_prompt'
    ) THEN
        ALTER TABLE recent_prompts ADD COLUMN refined_prompt TEXT;
    END IF;
END $$;

-- Add llm_model_name column to store the name of the LLM model used to refine the prompt
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='recent_prompts' AND column_name='llm_model_name'
    ) THEN
        ALTER TABLE recent_prompts ADD COLUMN llm_model_name TEXT;
    END IF;
END $$;

-- Add index on llm_model_name for better query performance
CREATE INDEX IF NOT EXISTS idx_recent_prompts_llm_model_name ON recent_prompts(llm_model_name);

-- Add index on refined_prompt for better query performance
CREATE INDEX IF NOT EXISTS idx_recent_prompts_refined_prompt ON recent_prompts(refined_prompt);

-- Create composite index involving llm_model_name after the column exists
CREATE INDEX IF NOT EXISTS idx_recent_prompts_user_prompt_llm ON recent_prompts(user_id, user_prompt, llm_model_name);

-- Update existing records to have empty strings instead of NULL for consistency
UPDATE recent_prompts 
SET refined_prompt = '' 
WHERE refined_prompt IS NULL;

UPDATE recent_prompts 
SET llm_model_name = '' 
WHERE llm_model_name IS NULL;

-- Add comments to document the new columns
COMMENT ON COLUMN recent_prompts.refined_prompt IS 'The refined version of the user prompt generated by an LLM model';
COMMENT ON COLUMN recent_prompts.llm_model_name IS 'The name of the LLM model used to refine the prompt (e.g., GPT-4o, Claude 3.5 Sonnet)';

-- =====================================================
-- 11. SYSTEM PROMPT SUPPORT TABLES (ratings, usage)
-- =====================================================
CREATE TABLE IF NOT EXISTS system_prompt_ratings (
    id SERIAL PRIMARY KEY,
    system_prompt_id INTEGER REFERENCES system_prompts(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating IN (1, 2, 3)),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(system_prompt_id, user_id)
);

CREATE TABLE IF NOT EXISTS system_prompt_usage (
    id SERIAL PRIMARY KEY,
    system_prompt_id INTEGER REFERENCES system_prompts(id) ON DELETE CASCADE,
    video_generation_id INTEGER REFERENCES video_generations(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 11a. RATE LIMIT STORE TABLE (for persistent rate limiting)
-- =====================================================
CREATE TABLE IF NOT EXISTS rate_limit_store (
    key VARCHAR(255) PRIMARY KEY,
    attempts INTEGER DEFAULT 1,
    reset_time BIGINT NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_store_reset_time ON rate_limit_store (reset_time);

-- =====================================================
-- 11b. FUNCTIONS & TRIGGERS
-- =====================================================
-- Prevent automatic user deletion
CREATE OR REPLACE FUNCTION prevent_user_deletion()
RETURNS TRIGGER AS $$
BEGIN
    RAISE NOTICE 'Attempt to delete user % detected. Only admin can delete users.', OLD.id;
    RAISE EXCEPTION 'Users cannot be automatically deleted. Only admins can delete users through the admin panel.';
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS prevent_user_deletion_trigger ON users;
CREATE TRIGGER prevent_user_deletion_trigger
    BEFORE DELETE ON users
    FOR EACH ROW
    EXECUTE FUNCTION prevent_user_deletion();

-- Cleanup expired sessions safely
CREATE OR REPLACE FUNCTION cleanup_expired_sessions_safely()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO deleted_count FROM sessions WHERE expires_at < NOW();
    DELETE FROM sessions WHERE expires_at < NOW();
    RAISE NOTICE 'Cleaned up % expired sessions. Users remain unaffected.', deleted_count;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Wilson lower bound and prompt stats
CREATE OR REPLACE FUNCTION calculate_wilson_lower_bound(
    positive_count INTEGER,
    neutral_count INTEGER,
    negative_count INTEGER
) RETURNS DECIMAL AS $$
DECLARE
    total_ratings INTEGER;
    weighted_positives DECIMAL;
    p_hat DECIMAL;
    z_score DECIMAL := 1.96;
    denominator DECIMAL;
    wilson_lower DECIMAL;
BEGIN
    total_ratings := positive_count + neutral_count + negative_count;
    IF total_ratings = 0 THEN
        RETURN 0.0000;
    END IF;
    weighted_positives := positive_count * 1.0 + neutral_count * 0.5;
    p_hat := weighted_positives / total_ratings;
    denominator := 1 + (z_score * z_score) / total_ratings;
    wilson_lower := (p_hat + (z_score * z_score) / (2 * total_ratings) - 
                    z_score * SQRT((p_hat * (1 - p_hat) + (z_score * z_score) / (4 * total_ratings)) / total_ratings)) / denominator;
    RETURN GREATEST(0.0000, LEAST(1.0000, wilson_lower));
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_system_prompt_stats(prompt_id INTEGER) RETURNS VOID AS $$
DECLARE
    total_ratings INTEGER;
    neutral_ratings INTEGER;
    negative_ratings INTEGER;
    total_uses INTEGER;
    usage_count INTEGER;
    usage_pct DECIMAL;
BEGIN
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

    SELECT COUNT(*) INTO usage_count FROM system_prompt_usage WHERE system_prompt_id = prompt_id;

    SELECT 
        CASE 
            WHEN (SELECT COUNT(*) FROM system_prompt_usage) > 0 
            THEN (usage_count::DECIMAL / (SELECT COUNT(*) FROM system_prompt_usage) * 100)
            ELSE 0 
        END INTO usage_pct;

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

DROP TRIGGER IF EXISTS update_prompt_stats_trigger ON system_prompt_ratings;
CREATE TRIGGER update_prompt_stats_trigger
    AFTER INSERT OR UPDATE OR DELETE ON system_prompt_ratings
    FOR EACH ROW EXECUTE FUNCTION trigger_update_prompt_stats();

DROP TRIGGER IF EXISTS update_usage_stats_trigger ON system_prompt_usage;
CREATE TRIGGER update_usage_stats_trigger
    AFTER INSERT OR DELETE ON system_prompt_usage
    FOR EACH ROW EXECUTE FUNCTION trigger_update_usage_stats();

-- =====================================================
-- 11c. INSERT DEFAULT SYSTEM PROMPTS (if they don't exist)
-- =====================================================
-- =====================================================
INSERT INTO system_prompts (name, content, description, is_default, category) 
VALUES 
    ('Default Video Prompt', 'You are a helpful assistant that creates engaging video content. Focus on creating clear, concise, and visually appealing videos that match the user''s requirements.', 'Default system prompt for video generation', true, 'video'),
    ('Default Video Prompt', 'You are a creative assistant that generates high-quality videos. Create visually stunning and relevant videos based on the user''s input.', 'Default system prompt for image generation', true, 'image')
ON CONFLICT (name) DO NOTHING;


-- Copy user_prompt to original_user_prompt where missing
UPDATE video_generations 
SET original_user_prompt = user_prompt 
WHERE original_user_prompt IS NULL;

-- Update video_generations to link to default system prompts where system_prompt is null
UPDATE video_generations 
SET system_prompt_id = (
    SELECT id FROM system_prompts 
    WHERE name = 'Default Video Prompt' AND is_default = true 
    LIMIT 1
)
WHERE system_prompt_id IS NULL AND system_prompt IS NOT NULL;

-- Add system prompt name and version columns to video_generations for easier data export
ALTER TABLE video_generations 
ADD COLUMN IF NOT EXISTS system_prompt_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS system_prompt_version VARCHAR(20);

-- Update existing records with system prompt names and versions
UPDATE video_generations 
SET 
    system_prompt_name = sp.name,
    system_prompt_version = sp.version
FROM system_prompts sp 
WHERE video_generations.system_prompt_id = sp.id;

-- For records without system_prompt_id but with system_prompt text, try to match by content
UPDATE video_generations 
SET 
    system_prompt_name = sp.name,
    system_prompt_version = sp.version,
    system_prompt_id = sp.id
FROM system_prompts sp 
WHERE video_generations.system_prompt_id IS NULL 
AND video_generations.system_prompt IS NOT NULL
AND video_generations.system_prompt ILIKE '%' || sp.content || '%';

-- Additional fallback: try to match by system prompt text content similarity
UPDATE video_generations 
SET 
    system_prompt_name = sp.name,
    system_prompt_version = sp.version,
    system_prompt_id = sp.id
FROM system_prompts sp 
WHERE video_generations.system_prompt_id IS NULL 
AND video_generations.system_prompt IS NOT NULL
AND video_generations.system_prompt_name IS NULL
AND (
    -- Match by content similarity (first 100 characters)
    LEFT(REPLACE(REPLACE(video_generations.system_prompt, ' ', ''), '\n', ''), 100) = 
    LEFT(REPLACE(REPLACE(sp.content, ' ', ''), '\n', ''), 100)
    OR
    -- Match by partial content
    video_generations.system_prompt ILIKE '%' || LEFT(sp.content, 50) || '%'
    OR
    -- Match by name in the system prompt text
    video_generations.system_prompt ILIKE '%' || sp.name || '%'
);

-- Final fallback: for any remaining unmatched records, try to match with default system prompts
UPDATE video_generations 
SET 
    system_prompt_name = sp.name,
    system_prompt_version = sp.version,
    system_prompt_id = sp.id
FROM system_prompts sp 
WHERE video_generations.system_prompt_id IS NULL 
AND video_generations.system_prompt IS NOT NULL
AND video_generations.system_prompt_name IS NULL
AND sp.is_default = TRUE
AND sp.is_active = TRUE;

-- Add LLM name and version columns for easier data export
ALTER TABLE video_generations 
ADD COLUMN IF NOT EXISTS llm_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS llm_version VARCHAR(50),
ADD COLUMN IF NOT EXISTS llm_prompt_text TEXT;

-- Extract LLM data from selected_llms and refined_prompts for existing records
-- This will populate llm_name with the LLM model name and llm_prompt_text with the refined prompt
UPDATE video_generations 
SET 
    llm_name = CASE 
        WHEN refined_prompts IS NOT NULL AND jsonb_typeof(refined_prompts) = 'object'
        THEN (
            SELECT key 
            FROM jsonb_each(refined_prompts) 
            WHERE value->>'refinedPrompt' IS NOT NULL
            LIMIT 1
        )
        WHEN selected_llms IS NOT NULL AND jsonb_array_length(selected_llms) > 0 
        THEN (selected_llms->>0)::text
        ELSE NULL 
    END,
    llm_version = CASE 
        WHEN refined_prompts IS NOT NULL AND jsonb_typeof(refined_prompts) = 'object'
        THEN (
            SELECT value->>'provider' 
            FROM jsonb_each(refined_prompts) 
            WHERE value->>'refinedPrompt' IS NOT NULL
            LIMIT 1
        )
        WHEN selected_llms IS NOT NULL AND jsonb_array_length(selected_llms) > 0 
        THEN (selected_llms->>0)::text
        ELSE NULL 
    END,
    llm_prompt_text = CASE 
        WHEN refined_prompts IS NOT NULL AND jsonb_typeof(refined_prompts) = 'object'
        THEN (
            SELECT value->>'refinedPrompt' 
            FROM jsonb_each(refined_prompts) 
            WHERE value->>'refinedPrompt' IS NOT NULL
            LIMIT 1
        )
        ELSE NULL 
    END
WHERE llm_name IS NULL;

-- Ensure refined_prompts contains proper LLM data structure for dataExportController
-- This will help the controller extract LLM names and prompt text correctly
UPDATE video_generations 
SET refined_prompts = CASE 
    WHEN refined_prompts IS NULL OR refined_prompts = '{}'::jsonb OR refined_prompts = 'null'::jsonb THEN
        CASE 
            WHEN selected_llms IS NOT NULL AND jsonb_array_length(selected_llms) > 0 THEN
                JSON_BUILD_OBJECT(
                    (selected_llms->>0)::text, 
                    JSON_BUILD_OBJECT(
                        'refinedPrompt', user_prompt,
                        'provider', (selected_llms->>0)::text
                    )
                )::jsonb
            ELSE '{}'::jsonb
        END
    WHEN jsonb_typeof(refined_prompts) = 'object' AND refined_prompts != '{}'::jsonb AND refined_prompts != 'null'::jsonb THEN
        refined_prompts
    ELSE
        CASE 
            WHEN selected_llms IS NOT NULL AND jsonb_array_length(selected_llms) > 0 THEN
                JSON_BUILD_OBJECT(
                    (selected_llms->>0)::text, 
                    JSON_BUILD_OBJECT(
                        'refinedPrompt', user_prompt,
                        'provider', (selected_llms->>0)::text
                    )
                )::jsonb
            ELSE '{}'::jsonb
        END
END
WHERE refined_prompts IS NULL 
OR refined_prompts = '{}'::jsonb 
OR refined_prompts = 'null'::jsonb
OR (jsonb_typeof(refined_prompts) = 'object' AND refined_prompts = '{}'::jsonb);

-- Populate rating_value based on tags for existing records
-- This is a heuristic mapping of common tags to a numerical rating.
UPDATE video_generations
SET rating_value = CASE
    WHEN tags::text ILIKE '%Perfect%' THEN 5
    WHEN tags::text ILIKE '%Nailed it%' THEN 5
    WHEN tags::text ILIKE '%Great%' THEN 4
    WHEN tags::text ILIKE '%Good%' THEN 3
    WHEN tags::text ILIKE '%Average%' THEN 2
    WHEN tags::text ILIKE '%Bad%' THEN 1
    ELSE NULL -- Keep as NULL if no matching tag is found
END
WHERE rating_value IS NULL AND tags IS NOT NULL;

-- Ensure refined_prompts JSONB structure is properly formatted for data export
-- This will help the dataExportController.js extract LLM names and prompt text correctly
UPDATE video_generations 
SET refined_prompts = CASE 
    WHEN refined_prompts IS NULL OR refined_prompts = 'null'::jsonb THEN '{}'::jsonb
    WHEN jsonb_typeof(refined_prompts) = 'string' THEN refined_prompts::jsonb
    ELSE refined_prompts
END
WHERE refined_prompts IS NOT NULL;

-- Ensure selected_llms is properly formatted as JSONB array
UPDATE video_generations 
SET selected_llms = CASE 
    WHEN selected_llms IS NULL OR selected_llms = 'null'::jsonb THEN '[]'::jsonb
    WHEN jsonb_typeof(selected_llms) = 'string' THEN selected_llms::jsonb
    ELSE selected_llms
END
WHERE selected_llms IS NOT NULL;

-- Update system_prompt field to use actual content from system_prompts table
-- This will ensure the dataExportController gets the correct system prompt text
UPDATE video_generations 
SET system_prompt = sp.content
FROM system_prompts sp 
WHERE video_generations.system_prompt_id = sp.id
AND (video_generations.system_prompt IS NULL OR video_generations.system_prompt = '' OR video_generations.system_prompt = 'Default system prompt content');

-- Ensure all video_generations have proper system prompt data linked
-- This will help with data export by ensuring every record has system prompt metadata
UPDATE video_generations 
SET 
    system_prompt_name = COALESCE(system_prompt_name, sp.name),
    system_prompt_version = COALESCE(system_prompt_version, sp.version),
    system_prompt_id = COALESCE(system_prompt_id, sp.id),
    system_prompt = COALESCE(system_prompt, sp.content)
FROM system_prompts sp 
WHERE video_generations.system_prompt_name IS NULL 
AND sp.is_default = TRUE 
AND sp.is_active = TRUE;

-- Final update to ensure all records have the correct system prompt content
UPDATE video_generations 
SET system_prompt = sp.content
FROM system_prompts sp 
WHERE video_generations.system_prompt_id = sp.id
AND (video_generations.system_prompt IS NULL 
     OR video_generations.system_prompt = '' 
     OR video_generations.system_prompt = 'Default system prompt content'
     OR video_generations.system_prompt LIKE '{%'); -- Replace JSON with actual content

-- Final comprehensive update to ensure all records have proper data structure
-- This addresses the data exporter showing null values
UPDATE video_generations 
SET 
    -- Ensure refined_prompts has proper structure for LLM data
    refined_prompts = CASE 
        WHEN refined_prompts IS NULL OR refined_prompts = '{}'::jsonb OR refined_prompts = 'null'::jsonb THEN
            CASE 
                WHEN selected_llms IS NOT NULL AND jsonb_array_length(selected_llms) > 0 THEN
                    JSON_BUILD_OBJECT(
                        (selected_llms->>0)::text, 
                        JSON_BUILD_OBJECT(
                            'refinedPrompt', user_prompt,
                            'provider', (selected_llms->>0)::text
                        )
                    )::jsonb
                ELSE '{}'::jsonb
            END
        ELSE refined_prompts
    END,
    -- Ensure system_prompt has proper structure for system prompt data
    system_prompt = CASE 
        WHEN system_prompt IS NULL OR system_prompt = '' THEN
            CASE 
                WHEN system_prompt_name IS NOT NULL THEN
                    JSON_BUILD_OBJECT(
                        'name', system_prompt_name,
                        'version', COALESCE(system_prompt_version, '1.0'),
                        'content', 'Default system prompt content'
                    )::text
                ELSE 'Default system prompt content'
            END
        WHEN system_prompt_name IS NOT NULL AND system_prompt NOT LIKE '{%' THEN
            JSON_BUILD_OBJECT(
                'name', system_prompt_name,
                'version', COALESCE(system_prompt_version, '1.0'),
                'content', system_prompt
            )::text
        ELSE system_prompt
    END
WHERE refined_prompts IS NULL 
OR refined_prompts = '{}'::jsonb 
OR refined_prompts = 'null'::jsonb
OR system_prompt IS NULL 
OR system_prompt = ''
OR (system_prompt_name IS NOT NULL AND system_prompt NOT LIKE '{%');

-- Add indexes for the new columns
CREATE INDEX IF NOT EXISTS idx_video_generations_system_prompt_name ON video_generations(system_prompt_name);
CREATE INDEX IF NOT EXISTS idx_video_generations_llm_name ON video_generations(llm_name);

-- Additional indexes for data export performance and JOIN optimization
CREATE INDEX IF NOT EXISTS idx_video_generations_user_prompt ON video_generations(user_prompt);
CREATE INDEX IF NOT EXISTS idx_video_generations_rating_value ON video_generations(rating_value);
CREATE INDEX IF NOT EXISTS idx_video_generations_flagged ON video_generations(flagged);
CREATE INDEX IF NOT EXISTS idx_video_generations_created_at_rating ON video_generations(created_at, rating_value);

-- System prompts indexes for better JOIN performance
CREATE INDEX IF NOT EXISTS idx_system_prompts_name_version ON system_prompts(name, version);
CREATE INDEX IF NOT EXISTS idx_system_prompts_is_active_default ON system_prompts(is_active, is_default);

-- Composite indexes for complex data export queries
CREATE INDEX IF NOT EXISTS idx_video_generations_export_composite ON video_generations(user_id, created_at, rating_value, flagged);
CREATE INDEX IF NOT EXISTS idx_recent_prompts_export_composite ON recent_prompts(user_id, user_prompt, created_at);

-- =====================================================
-- 13. DATA EXPORT OPTIMIZATION
-- =====================================================
-- Ensure all video_generations have proper system_prompt_id relationships
UPDATE video_generations 
SET system_prompt_id = sp.id
FROM system_prompts sp 
WHERE video_generations.system_prompt_id IS NULL 
AND video_generations.system_prompt IS NOT NULL
AND (
  video_generations.system_prompt ILIKE '%' || sp.name || '%'
  OR video_generations.system_prompt ILIKE '%' || sp.content || '%'
)
AND sp.is_active = TRUE;

-- Ensure all video_generations have proper system prompt metadata
UPDATE video_generations 
SET 
  system_prompt_name = COALESCE(system_prompt_name, sp.name),
  system_prompt_version = COALESCE(system_prompt_version, sp.version),
  system_prompt = COALESCE(system_prompt, sp.content)
FROM system_prompts sp 
WHERE video_generations.system_prompt_id = sp.id
AND (video_generations.system_prompt_name IS NULL 
     OR video_generations.system_prompt IS NULL);

-- Ensure recent_prompts has proper data for JOIN operations
-- This will help the data export controller find matching LLM data
UPDATE recent_prompts 
SET 
  refined_prompt = COALESCE(refined_prompt, ''),
  llm_model_name = COALESCE(llm_model_name, '')
WHERE refined_prompt IS NULL OR llm_model_name IS NULL;

-- Add foreign key constraints for better data integrity
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_video_generations_system_prompt_id'
    ) THEN
        ALTER TABLE video_generations
        ADD CONSTRAINT fk_video_generations_system_prompt_id
        FOREIGN KEY (system_prompt_id) REFERENCES system_prompts(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Update the data export query to use the new columns
-- This ensures the dataExportController.js will get the correct data
-- The controller expects these columns to be populated for proper data export

-- =====================================================
-- 14. FINAL DATA INTEGRITY CHECKS
-- =====================================================
-- Ensure all tables have proper data for data export functionality
-- This section ensures that when users run the complete database setup,
-- all the data export features work immediately

-- Verify system_prompts table has default data
INSERT INTO system_prompts (name, content, description, is_default, category, version) 
VALUES 
    ('Google Best Practices', 'You are a helpful assistant that creates engaging video content. Focus on creating clear, concise, and visually appealing videos that match the user''s requirements.', 'Default system prompt for video generation', true, 'video', '1.0'),
    ('Creative Video Assistant', 'You are a creative assistant that generates high-quality videos. Create visually stunning and relevant videos based on the user''s input.', 'Creative system prompt for video generation', true, 'video', '1.0')
ON CONFLICT (name) DO NOTHING;

-- Ensure all video_generations have proper system_prompt_id if missing
UPDATE video_generations 
SET system_prompt_id = (
    SELECT id FROM system_prompts 
    WHERE is_default = true AND is_active = true 
    ORDER BY id LIMIT 1
)
WHERE system_prompt_id IS NULL;

-- Ensure all video_generations have proper system prompt content
UPDATE video_generations 
SET system_prompt = sp.content
FROM system_prompts sp 
WHERE video_generations.system_prompt_id = sp.id
AND (video_generations.system_prompt IS NULL OR video_generations.system_prompt = '');

-- Final verification queries (for debugging)
-- These will help identify any remaining data issues
DO $$
DECLARE
    missing_system_prompts INTEGER;
    missing_recent_prompts INTEGER;
    total_video_generations INTEGER;
BEGIN
    -- Check for video_generations without system_prompt_id
    SELECT COUNT(*) INTO missing_system_prompts 
    FROM video_generations 
    WHERE system_prompt_id IS NULL;
    
    -- Check for video_generations without recent_prompts data
    SELECT COUNT(*) INTO missing_recent_prompts 
    FROM video_generations vg
    LEFT JOIN recent_prompts rp ON (
        rp.user_id = vg.user_id 
        AND rp.user_prompt = vg.user_prompt
        AND rp.refined_prompt IS NOT NULL
        AND rp.llm_model_name IS NOT NULL
    )
    WHERE rp.id IS NULL;
    
    -- Get total video_generations count
    SELECT COUNT(*) INTO total_video_generations FROM video_generations;
    
    -- Log the results
    RAISE NOTICE 'Database setup complete:';
    RAISE NOTICE 'Total video_generations: %', total_video_generations;
    RAISE NOTICE 'Video_generations missing system_prompt_id: %', missing_system_prompts;
    RAISE NOTICE 'Video_generations without recent_prompts data: %', missing_recent_prompts;
    
    IF missing_system_prompts > 0 THEN
        RAISE WARNING 'Some video_generations are missing system_prompt_id. Data export may show incomplete system prompt information.';
    END IF;
    
    IF missing_recent_prompts > 0 THEN
        RAISE WARNING 'Some video_generations do not have corresponding recent_prompts data. Data export may show incomplete LLM information.';
    END IF;
END $$;

-- =====================================================
-- 15. MARK THIS MIGRATION AS COMPLETED
-- =====================================================
INSERT INTO migrations (filename) 
VALUES ('complete_database_setup.sql') 
ON CONFLICT (filename) DO NOTHING;

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================
-- This migration has set up the complete database structure
-- All tables, columns, indexes, and default data have been created
-- The migration is tracked in the migrations table
