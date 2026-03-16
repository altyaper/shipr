-- Add console_logs and network_logs columns to check_runs
ALTER TABLE check_runs ADD COLUMN IF NOT EXISTS console_logs JSONB;
ALTER TABLE check_runs ADD COLUMN IF NOT EXISTS network_logs JSONB;
