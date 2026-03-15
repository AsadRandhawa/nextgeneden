-- Create image_generations table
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

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_image_generations_user_id ON image_generations(user_id);
CREATE INDEX IF NOT EXISTS idx_image_generations_prompt_id ON image_generations(prompt_id);
CREATE INDEX IF NOT EXISTS idx_image_generations_created_at ON image_generations(created_at);
CREATE INDEX IF NOT EXISTS idx_image_generations_status ON image_generations(status);

-- Add comments for documentation
COMMENT ON TABLE image_generations IS 'Stores detailed information about image generation results';
COMMENT ON COLUMN image_generations.prompt_id IS 'Reference to the original prompt';
COMMENT ON COLUMN image_generations.selected_models IS 'JSON array of selected model information';
COMMENT ON COLUMN image_generations.reference_image IS 'Whether a reference image was used';
COMMENT ON COLUMN image_generations.metadata IS 'Additional metadata from the AI service';
COMMENT ON COLUMN image_generations.settings IS 'Generation settings used';
