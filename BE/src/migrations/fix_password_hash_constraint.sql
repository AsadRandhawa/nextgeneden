-- Fix password_hash constraint migration
-- This migration makes the password_hash column nullable since we're using access codes instead
-- Date: 2025-09-02

-- Make password_hash column nullable
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- Update existing records to have NULL password_hash if they don't have one
UPDATE users SET password_hash = NULL WHERE password_hash = '';

-- Add a comment to document why this field is nullable
COMMENT ON COLUMN users.password_hash IS 'Nullable - system uses access codes instead of passwords';
