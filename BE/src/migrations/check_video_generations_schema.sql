-- Check video_generations table schema
-- Date: 2025-09-02

-- Get table structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'video_generations' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Get table size and row count
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables 
WHERE tablename = 'video_generations';

SELECT COUNT(*) as total_rows FROM video_generations;
