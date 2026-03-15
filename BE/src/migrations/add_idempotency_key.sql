-- Adds idempotency support to video_generations to prevent duplicate generations
-- Safe to run multiple times

BEGIN;

-- 1) Add column if it does not exist
ALTER TABLE IF EXISTS video_generations
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

-- 2) Optional: add a not-unique index to speed up lookups by (user_id, idempotency_key)
-- Note: We intentionally do not enforce UNIQUE here to avoid blocking if collisions occur; logic handles it.
CREATE INDEX IF NOT EXISTS idx_video_generations_user_id_idem
  ON video_generations(user_id, idempotency_key);

COMMIT;


