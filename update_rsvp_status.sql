-- Add status column to match_players
ALTER TABLE match_players ADD COLUMN IF NOT EXISTS status text DEFAULT 'confirmed';

-- Update existing rows to be 'confirmed' (unnecessary due to default, but good for clarity)
UPDATE match_players SET status = 'confirmed' WHERE status IS NULL;
