ALTER TABLE checks ADD COLUMN IF NOT EXISTS degradation_thresholds JSONB;
ALTER TABLE check_runs ADD COLUMN IF NOT EXISTS degradation_reasons JSONB;
CREATE INDEX IF NOT EXISTS idx_check_runs_status ON check_runs(status);
UPDATE check_runs SET status = 'healthy' WHERE status = 'completed';
UPDATE checks SET previous_run_status = 'healthy' WHERE previous_run_status = 'completed';
