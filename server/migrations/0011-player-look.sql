-- Character looks: the frog a player made when they signed up, { skin, eyes, cloak } (colours from
-- RULES.LOOKS). Null until they choose one.
ALTER TABLE players ADD COLUMN IF NOT EXISTS look JSONB;
