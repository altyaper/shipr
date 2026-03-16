ALTER TABLE checks ADD COLUMN IF NOT EXISTS last_scheduled_at TIMESTAMP WITH TIME ZONE;
CREATE INDEX IF NOT EXISTS idx_checks_schedule_interval ON checks(schedule_interval) WHERE schedule_interval IS NOT NULL;
