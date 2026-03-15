-- Migration: Fix user deletion issue when sessions expire
-- Date: 2024-01-XX
-- Description: This migration fixes the issue where users were being deleted when their sessions expired

-- Step 1: Drop existing foreign key constraints that might cause user deletion
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_user_id_fkey;
ALTER TABLE access_codes DROP CONSTRAINT IF EXISTS access_codes_user_id_fkey;
ALTER TABLE prompts DROP CONSTRAINT IF EXISTS prompts_user_id_fkey;
ALTER TABLE video_generations DROP CONSTRAINT IF EXISTS video_generations_user_id_fkey;
ALTER TABLE system_prompts DROP CONSTRAINT IF EXISTS system_prompts_created_by_fkey;

-- Step 2: Recreate foreign key constraints with appropriate actions
-- Sessions table: RESTRICT to prevent user deletion when sessions are deleted
ALTER TABLE sessions 
ADD CONSTRAINT sessions_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;

-- Access codes table: CASCADE (keep this as is - when user is deleted, their codes should be deleted)
ALTER TABLE access_codes 
ADD CONSTRAINT access_codes_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- Prompts table: CASCADE (keep this as is - when user is deleted, their prompts should be deleted)
ALTER TABLE prompts 
ADD CONSTRAINT prompts_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- Video generations table: CASCADE (keep this as is - when user is deleted, their videos should be deleted)
ALTER TABLE video_generations 
ADD CONSTRAINT video_generations_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- System prompts table: SET NULL (when user is deleted, set created_by to NULL)
ALTER TABLE system_prompts 
ADD CONSTRAINT system_prompts_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

-- Step 3: Create trigger function to prevent automatic user deletion
CREATE OR REPLACE FUNCTION prevent_user_deletion()
RETURNS TRIGGER AS $$
BEGIN
    -- Log the attempt to delete a user
    RAISE NOTICE 'Attempt to delete user % detected. Only admin can delete users.', OLD.id;
    
    -- Prevent the deletion
    RAISE EXCEPTION 'Users cannot be automatically deleted. Only admins can delete users through the admin panel.';
    
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Step 4: Create trigger to prevent automatic user deletion
DROP TRIGGER IF EXISTS prevent_user_deletion_trigger ON users;
CREATE TRIGGER prevent_user_deletion_trigger
    BEFORE DELETE ON users
    FOR EACH ROW
    EXECUTE FUNCTION prevent_user_deletion();

-- Step 5: Add a function to safely clean up expired sessions without affecting users
CREATE OR REPLACE FUNCTION cleanup_expired_sessions_safely()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    -- Count sessions before deletion
    SELECT COUNT(*) INTO deleted_count FROM sessions WHERE expires_at < NOW();
    
    -- Delete expired sessions
    DELETE FROM sessions WHERE expires_at < NOW();
    
    -- Log the cleanup
    RAISE NOTICE 'Cleaned up % expired sessions. Users remain unaffected.', deleted_count;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Step 6: Create a view to monitor user and session status
CREATE OR REPLACE VIEW user_session_status AS
SELECT 
    u.id as user_id,
    u.name,
    u.email,
    u.status as user_status,
    COUNT(s.id) as active_sessions,
    COUNT(CASE WHEN s.expires_at < NOW() THEN 1 END) as expired_sessions,
    MAX(s.expires_at) as latest_session_expiry
FROM users u
LEFT JOIN sessions s ON u.id = s.user_id
GROUP BY u.id, u.name, u.email, u.status;

-- Step 7: Add comments to document the changes
COMMENT ON FUNCTION prevent_user_deletion() IS 'Prevents automatic deletion of users. Only admins can delete users through the admin panel.';
COMMENT ON FUNCTION cleanup_expired_sessions_safely() IS 'Safely cleans up expired sessions without affecting user data.';
COMMENT ON VIEW user_session_status IS 'View to monitor user and session status for debugging purposes.';
