-- Ensure duplicate video generations are prevented for the same user/idempotency key
-- Partial unique index (only when idempotency_key IS NOT NULL)
CREATE UNIQUE INDEX IF NOT EXISTS uniq_video_generations_user_id_idem
ON video_generations(user_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;


