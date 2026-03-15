-- Direct SQL to update prompt rankings for testing
-- Run this in your PostgreSQL database

-- Update "Ali's latest prompt" (ID: 36) with high ratings
UPDATE system_prompts 
SET 
    positive_ratings = 60,
    neutral_ratings = 25, 
    negative_ratings = 15,
    wilson_lower_bound = calculate_wilson_lower_bound(60, 25, 15),
    updated_at = NOW()
WHERE id = 36;

-- Update another prompt with medium ratings
UPDATE system_prompts 
SET 
    positive_ratings = 30,
    neutral_ratings = 20,
    negative_ratings = 10,
    wilson_lower_bound = calculate_wilson_lower_bound(30, 20, 10),
    updated_at = NOW()
WHERE id = 42;

-- Update a third prompt with low ratings
UPDATE system_prompts 
SET 
    positive_ratings = 5,
    neutral_ratings = 15,
    negative_ratings = 30,
    wilson_lower_bound = calculate_wilson_lower_bound(5, 15, 30),
    updated_at = NOW()
WHERE id = 31;

-- Check the results
SELECT 
    id, 
    name, 
    positive_ratings, 
    neutral_ratings, 
    negative_ratings,
    wilson_lower_bound,
    ROUND(wilson_lower_bound * 100) as rank_percentage
FROM system_prompts 
WHERE id IN (36, 42, 31)
ORDER BY wilson_lower_bound DESC;
