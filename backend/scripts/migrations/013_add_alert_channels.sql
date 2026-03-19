CREATE TABLE IF NOT EXISTS alert_channels (
  id SERIAL PRIMARY KEY,
  hash_id VARCHAR(64) UNIQUE NOT NULL,
  type VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alert_channels_type ON alert_channels(type);

DROP TRIGGER IF EXISTS trg_alert_channels_updated_at ON alert_channels;
CREATE TRIGGER trg_alert_channels_updated_at
  BEFORE UPDATE ON alert_channels
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
