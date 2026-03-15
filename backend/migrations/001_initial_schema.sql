CREATE TABLE IF NOT EXISTS checks (
  id SERIAL PRIMARY KEY,
  hash_id VARCHAR(32) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  script_content TEXT NOT NULL,
  environment VARCHAR(50) NOT NULL DEFAULT 'production',
  user_id VARCHAR(255) NOT NULL DEFAULT 'anonymous',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_checks_hash_id ON checks(hash_id);
CREATE INDEX IF NOT EXISTS idx_checks_user_id ON checks(user_id);

-- Auto-update updated_at on row modification
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_checks_updated_at ON checks;
CREATE TRIGGER trg_checks_updated_at
  BEFORE UPDATE ON checks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
