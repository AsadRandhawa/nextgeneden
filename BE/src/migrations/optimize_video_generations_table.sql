-- Optimize video_generations table performance
-- Date: 2025-09-02

-- Analyze the table to update statistics
ANALYZE video_generations;

-- Vacuum the table to reclaim space and update statistics
VACUUM ANALYZE video_generations;

-- Check table size and statistics
SELECT 
    schemaname,
    tablename,
    attname,
    n_distinct,
    correlation
FROM pg_stats 
WHERE tablename = 'video_generations' 
AND attname IN ('created_at', 'user_id', 'status', 'video_model');

-- Check if the indexes are being used
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes 
WHERE tablename = 'video_generations';
