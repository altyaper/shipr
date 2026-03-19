-- Create setup_scripts table
CREATE TABLE IF NOT EXISTS setup_scripts (
  id SERIAL PRIMARY KEY,
  hash_id VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  script_content TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_setup_scripts_hash_id ON setup_scripts(hash_id);

-- Add setup_script_hash_id to checks table
ALTER TABLE checks ADD COLUMN IF NOT EXISTS setup_script_hash_id VARCHAR(64) REFERENCES setup_scripts(hash_id) ON DELETE SET NULL;
