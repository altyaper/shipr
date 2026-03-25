ALTER TABLE checks
  ADD COLUMN IF NOT EXISTS alert_channel_ids JSONB;
