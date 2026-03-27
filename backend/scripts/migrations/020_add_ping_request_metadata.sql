-- Migration 020: Add hash_id and request metadata columns to heartbeat_pings

ALTER TABLE heartbeat_pings
  ADD COLUMN IF NOT EXISTS hash_id VARCHAR(64) UNIQUE,
  ADD COLUMN IF NOT EXISTS method VARCHAR(10) DEFAULT 'GET',
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS source_ip VARCHAR(45),
  ADD COLUMN IF NOT EXISTS headers JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS from_status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS to_status VARCHAR(20);
