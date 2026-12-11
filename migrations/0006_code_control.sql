-- Code control: a batch of codes can have a last day on which unused codes may still be started,
-- and unused codes can be withdrawn. Codes that are already in use keep working.
ALTER TABLE codes ADD COLUMN expires_at INTEGER;   -- unix time after which an unused code can no longer be started
ALTER TABLE codes ADD COLUMN revoked_at INTEGER;   -- set when an unused code is withdrawn
