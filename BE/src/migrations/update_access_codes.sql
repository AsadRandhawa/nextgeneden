-- Update existing access codes to have 7-day expiration
UPDATE access_codes
SET expires_at = created_at + INTERVAL '7 days'
WHERE is_active = true;

-- Reactivate recently expired codes
UPDATE access_codes
SET is_active = true
WHERE created_at >= NOW() - INTERVAL '7 days'
  AND is_active = false;