CREATE TABLE IF NOT EXISTS environment_variables (
  id            SERIAL PRIMARY KEY,
  hash_id       VARCHAR(64) UNIQUE NOT NULL,
  key           VARCHAR(255) NOT NULL UNIQUE,
  value         TEXT NOT NULL,
  is_secret     BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_env_vars_is_secret ON environment_variables(is_secret);

DROP TRIGGER IF EXISTS trg_env_vars_updated_at ON environment_variables;
CREATE TRIGGER trg_env_vars_updated_at
  BEFORE UPDATE ON environment_variables
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
