-- Add avatar URL for profile pictures from OAuth providers
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(512);
