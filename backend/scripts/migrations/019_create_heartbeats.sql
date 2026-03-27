-- Migration 019: Create heartbeat monitoring tables

CREATE TABLE IF NOT EXISTS heartbeats (
  id            SERIAL PRIMARY KEY,
  hash_id       VARCHAR(64) UNIQUE NOT NULL,
  name          VARCHAR(255) NOT NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'new',
  period_seconds INTEGER NOT NULL,
  grace_seconds  INTEGER NOT NULL,
  last_ping_at  TIMESTAMP WITH TIME ZONE,
  alert_policy  VARCHAR(20) NOT NULL DEFAULT 'global',
  alert_config  JSONB NOT NULL DEFAULT '{}',
  alert_channel_ids TEXT[] NOT NULL DEFAULT '{}',
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS heartbeat_pings (
  id                 SERIAL PRIMARY KEY,
  heartbeat_hash_id  VARCHAR(64) NOT NULL REFERENCES heartbeats(hash_id) ON DELETE CASCADE,
  pinged_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_heartbeat_pings_hash_pinged
  ON heartbeat_pings (heartbeat_hash_id, pinged_at);

CREATE TABLE IF NOT EXISTS heartbeat_state_changes (
  id                 SERIAL PRIMARY KEY,
  heartbeat_hash_id  VARCHAR(64) NOT NULL REFERENCES heartbeats(hash_id) ON DELETE CASCADE,
  from_status        VARCHAR(20) NOT NULL,
  to_status          VARCHAR(20) NOT NULL,
  changed_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_heartbeat_state_changes_hash_changed
  ON heartbeat_state_changes (heartbeat_hash_id, changed_at);

-- Auto-update updated_at on heartbeats
CREATE OR REPLACE FUNCTION update_heartbeats_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_heartbeats_updated_at ON heartbeats;
CREATE TRIGGER trg_heartbeats_updated_at
  BEFORE UPDATE ON heartbeats
  FOR EACH ROW
  EXECUTE FUNCTION update_heartbeats_updated_at();
