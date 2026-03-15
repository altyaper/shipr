ALTER TABLE checks
  ADD COLUMN IF NOT EXISTS previous_run_status VARCHAR(20);
