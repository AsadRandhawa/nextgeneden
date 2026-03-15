-- Migration: Add video generation and system prompt tables
-- Date: 2024-01-XX

-- Add access_level column to users table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'access_level') THEN
        ALTER TABLE users ADD COLUMN access_level VARCHAR(50) DEFAULT 'basic';
    END IF;
END $$;

-- Create system_prompts table
CREATE TABLE IF NOT EXISTS system_prompts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    version VARCHAR(20) DEFAULT '1.0',
    description TEXT,
    created_by INTEGER REFERENCES users(id),
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    category VARCHAR(100) DEFAULT 'general',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create video_generations table
CREATE TABLE IF NOT EXISTS video_generations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    user_prompt TEXT NOT NULL,
    system_prompt TEXT,
    video_model VARCHAR(100),
    selected_llms JSONB, -- Array of selected LLM models
    reference_images JSONB, -- Array of image URLs/metadata
    refined_prompts JSONB, -- Object with LLM name as key and refined prompt as value
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'refining', 'generating', 'completed', 'failed'
    access_level VARCHAR(50) DEFAULT 'basic',
    generated_videos JSONB, -- Array of generated video URLs and metadata
    comments TEXT,
    tags JSONB, -- Array of tags like "Complete Match", "Spatially Accurate", etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_system_prompts_name ON system_prompts(name);
CREATE INDEX IF NOT EXISTS idx_system_prompts_category ON system_prompts(category);
CREATE INDEX IF NOT EXISTS idx_system_prompts_is_default ON system_prompts(is_default);
CREATE INDEX IF NOT EXISTS idx_system_prompts_is_active ON system_prompts(is_active);

CREATE INDEX IF NOT EXISTS idx_video_generations_user_id ON video_generations(user_id);
CREATE INDEX IF NOT EXISTS idx_video_generations_status ON video_generations(status);
CREATE INDEX IF NOT EXISTS idx_video_generations_created_at ON video_generations(created_at);
CREATE INDEX IF NOT EXISTS idx_video_generations_video_model ON video_generations(video_model);

-- Insert default system prompts
INSERT INTO system_prompts (name, content, version, description, is_default, category) VALUES
(
    'Google Best Practices',
    'You are an expert video prompt engineer. Your task is to refine user prompts for video generation by adding specific details about:

1. **Camera Motion**: Specify camera movements (static, pan, zoom, tracking, etc.)
2. **Composition**: Describe framing, shot types, and visual composition
3. **Lighting**: Detail lighting conditions, mood, and atmosphere
4. **Style**: Define visual style, color grading, and aesthetic approach
5. **Action**: Clarify what is happening in the scene
6. **Ambiance**: Set the overall mood and environment

Format your response as a structured prompt with clear sections. Be specific and detailed while maintaining the original intent of the user prompt.',
    '1.0',
    'Default system prompt for video generation following Google best practices',
    TRUE,
    'general'
),
(
    'Cinematic Enhancement',
    'You are a cinematic director and visual storyteller. Transform user prompts into detailed cinematic descriptions that include:

1. **Visual Style**: Cinematic techniques, color palette, and visual effects
2. **Camera Work**: Professional camera movements, angles, and framing
3. **Lighting Design**: Cinematic lighting setups and mood creation
4. **Composition**: Rule of thirds, leading lines, and visual balance
5. **Pacing**: Temporal flow and visual rhythm
6. **Atmosphere**: Emotional tone and environmental details

Create prompts that would work for high-quality cinematic video production.',
    '1.0',
    'Enhanced cinematic style for professional video generation',
    FALSE,
    'cinematic'
),
(
    'Technical Precision',
    'You are a technical video specification expert. Refine user prompts with precise technical details:

1. **Resolution & Quality**: Specify technical quality parameters
2. **Frame Rate**: Define temporal characteristics
3. **Aspect Ratio**: Specify visual dimensions and framing
4. **Color Space**: Define color accuracy and grading
5. **Motion**: Precise camera and object movement specifications
6. **Composition**: Technical framing and layout details

Focus on technical accuracy and reproducibility.',
    '1.0',
    'Technical specification focused prompt refinement',
    FALSE,
    'technical'
);

-- Add default_video_model column to users table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'default_video_model') THEN
        ALTER TABLE users ADD COLUMN default_video_model VARCHAR(100) DEFAULT 'seedance-1.0';
    END IF;
END $$;
