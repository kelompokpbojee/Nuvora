-- NUVORA — Tahap 4: pelacakan versi & observability (idempoten).
-- Kolom `version` ditambahkan oleh client.ts setelah memeriksa PRAGMA table_info,
-- karena ALTER TABLE ADD COLUMN tidak idempoten di SQLite.

CREATE TABLE IF NOT EXISTS observability_events (
  id          TEXT PRIMARY KEY,
  user_id     TEXT,
  kind        TEXT NOT NULL,
  message     TEXT NOT NULL,
  detail      TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_obs_created ON observability_events(created_at DESC);

CREATE TABLE IF NOT EXISTS sync_operations (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   TEXT NOT NULL,
  kind        TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('pending','synced','conflict','failed')),
  result_json TEXT,
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  UNIQUE(user_id, client_id)
);
CREATE INDEX IF NOT EXISTS idx_sync_user ON sync_operations(user_id, status);
