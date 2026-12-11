-- NUVORA — Tahap 3: aturan kategori, impor CSV, transaksi berulang
-- Idempoten. Berjalan setelah 0001_init.sql.

-- Aturan kategorisasi yang dapat dikonfigurasi & dibatalkan.
CREATE TABLE IF NOT EXISTS category_rules (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  match_type  TEXT NOT NULL CHECK (match_type IN ('contains','exact','prefix')),
  pattern     TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  priority    INTEGER NOT NULL DEFAULT 100,
  is_active   INTEGER NOT NULL DEFAULT 1,
  source      TEXT NOT NULL DEFAULT 'manual'
                CHECK (source IN ('manual','user_correction')),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rules_user ON category_rules(user_id, priority);

-- Kelompok impor: auditable, dapat dicabut, menyimpan ringkasan (bukan payload sensitif).
CREATE TABLE IF NOT EXISTS import_batches (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filename      TEXT NOT NULL,
  source        TEXT NOT NULL DEFAULT 'csv' CHECK (source IN ('csv','provider')),
  status        TEXT NOT NULL CHECK (status IN ('preview','completed','failed','revoked')),
  total_rows    INTEGER NOT NULL DEFAULT 0,
  imported_rows INTEGER NOT NULL DEFAULT 0,
  skipped_rows  INTEGER NOT NULL DEFAULT 0,
  error_rows    INTEGER NOT NULL DEFAULT 0,
  errors_json   TEXT,
  consent_at    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_import_user ON import_batches(user_id, created_at DESC);

-- Baris yang dilewati (duplikat / error) untuk penelusuran.
CREATE TABLE IF NOT EXISTS import_rows (
  id         TEXT PRIMARY KEY,
  batch_id   TEXT NOT NULL REFERENCES import_batches(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  raw        TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_import_rows_batch ON import_rows(batch_id);
