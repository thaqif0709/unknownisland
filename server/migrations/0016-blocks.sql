-- B1 (flag building): the blocks players have built, a row per 32 m chunk with its cells as
-- [[i, k, j, material, shape, turn, upside], ...] (server/shared/blocks.js), and a log of every
-- block placed or broken (who, when) for an admin's rollback (B2).
CREATE TABLE IF NOT EXISTS block_chunks (
  island_id INT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
  chunk TEXT NOT NULL,
  cells JSONB NOT NULL,
  PRIMARY KEY (island_id, chunk)
);
CREATE TABLE IF NOT EXISTS block_log (
  id BIGSERIAL PRIMARY KEY,
  island_id INT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
  player_id INT,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  action TEXT NOT NULL,
  cell JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS block_log_island_at ON block_log (island_id, at);
