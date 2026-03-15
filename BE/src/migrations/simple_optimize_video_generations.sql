-- Simple optimization for video_generations table
-- Date: 2025-09-02

-- Analyze the table to update statistics
ANALYZE video_generations;

-- Check table size
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables 
WHERE tablename = 'video_generations';

-- Check row count
SELECT COUNT(*) as total_rows FROM video_generations;
