-- Foraging (flag forage): the crab pots set in the sea on each island, as [{ id, x, z, by, catch }].
ALTER TABLE islands ADD COLUMN IF NOT EXISTS pots JSONB;
