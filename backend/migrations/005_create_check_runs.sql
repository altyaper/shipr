CREATE TABLE IF NOT EXISTS check_runs (
  id SERIAL PRIMARY KEY,
  check_hash_id VARCHAR(32) NOT NULL REFERENCES checks(hash_id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL,
  duration_ms INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_check_runs_hash_created ON check_runs(check_hash_id, created_at DESC);
