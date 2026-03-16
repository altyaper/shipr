-- Widen checks.hash_id to fit UUIDs (36 chars) alongside existing 22-char base64url values
ALTER TABLE checks ALTER COLUMN hash_id TYPE VARCHAR(64);
ALTER TABLE check_runs ALTER COLUMN check_hash_id TYPE VARCHAR(64);

-- Add hash_id column to check_runs
ALTER TABLE check_runs ADD COLUMN IF NOT EXISTS hash_id VARCHAR(64);

-- Backfill existing check_runs rows with UUIDs
UPDATE check_runs SET hash_id = gen_random_uuid()::text WHERE hash_id IS NULL;

-- Make it NOT NULL + unique after backfill
ALTER TABLE check_runs ALTER COLUMN hash_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_check_runs_hash_id ON check_runs(hash_id);
