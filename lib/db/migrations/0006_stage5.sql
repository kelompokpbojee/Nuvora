-- NUVORA — Tahap 5: preferensi notifikasi lanjutan & jejak penggunaan AI
-- Kolom baru ditambahkan idempoten oleh client.ts (PRAGMA table_info).

CREATE TABLE IF NOT EXISTS ai_usage (
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period         TEXT NOT NULL,
  requests       INTEGER NOT NULL DEFAULT 0,
  tokens_in      INTEGER NOT NULL DEFAULT 0,
  tokens_out     INTEGER NOT NULL DEFAULT 0,
  cost_estimate  INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  PRIMARY KEY (user_id, period)
);

CREATE TABLE IF NOT EXISTS ai_requests (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question     TEXT NOT NULL,
  answer       TEXT NOT NULL,
  basis        TEXT,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_req_user ON ai_requests(user_id, created_at DESC);
