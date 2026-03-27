CREATE TABLE IF NOT EXISTS test_error_groups (
  id            SERIAL PRIMARY KEY,
  hash_id       VARCHAR(64) UNIQUE NOT NULL,
  check_hash_id VARCHAR(64) NOT NULL REFERENCES checks(hash_id) ON DELETE CASCADE,
  message       TEXT NOT NULL,
  first_seen    TIMESTAMP WITH TIME ZONE NOT NULL,
  last_seen     TIMESTAMP WITH TIME ZONE NOT NULL,
  event_count   INTEGER NOT NULL DEFAULT 1,
  error_category VARCHAR(30) NOT NULL DEFAULT 'other',
  status        VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_test_error_groups_check_status
  ON test_error_groups(check_hash_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_test_error_groups_check_message
  ON test_error_groups(check_hash_id, md5(message));

DROP TRIGGER IF EXISTS trg_test_error_groups_updated_at ON test_error_groups;
CREATE TRIGGER trg_test_error_groups_updated_at
  BEFORE UPDATE ON test_error_groups
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
