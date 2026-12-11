-- NUVORA — Initial schema (Stage 1 + Core Financial Engine)
-- Target: SQLite (local dev). The same logical model maps to PostgreSQL/Supabase;
-- see docs/postgres-migration.md for the RLS-enabled equivalent.
--
-- Conventions:
--   * All monetary values are INTEGER Rupiah (IDR has no circulating minor unit).
--     Never use floating point for money.
--   * Timestamps are ISO-8601 UTC strings.
--   * Every user-owned table has user_id and an ownership index.
--   * Financial records are never hard-deleted; they are voided via status.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------- users
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name     TEXT,
  locale        TEXT NOT NULL DEFAULT 'id-ID',
  currency      TEXT NOT NULL DEFAULT 'IDR',
  timezone      TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  pin_hash      TEXT,                       -- optional app PIN (hash only)
  pin_enabled   INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

-- ------------------------------------------------------------- sessions
CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  device_name TEXT,
  created_at  TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  revoked_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ------------------------------------------------------------- profiles
CREATE TABLE IF NOT EXISTS profiles (
  user_id       TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name  TEXT,
  avatar_url    TEXT,
  financial_goal TEXT,
  onboarded     INTEGER NOT NULL DEFAULT 0,
  balance_hidden INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

-- ----------------------------------------------------------- categories
CREATE TABLE IF NOT EXISTS categories (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'expense'
                CHECK (kind IN ('expense','income','both')),
  icon        TEXT NOT NULL DEFAULT 'circle',
  color       TEXT NOT NULL DEFAULT '#20B486',
  is_system   INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  UNIQUE(user_id, name, kind)
);
CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);

-- ------------------------------------------------------------- accounts
CREATE TABLE IF NOT EXISTS accounts (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  type            TEXT NOT NULL CHECK (type IN
                    ('cash','bank','ewallet','savings','custom')),
  opening_balance INTEGER NOT NULL DEFAULT 0,
  currency        TEXT NOT NULL DEFAULT 'IDR',
  institution     TEXT,
  note            TEXT,
  is_archived     INTEGER NOT NULL DEFAULT 0,
  -- Balance provenance: recorded (manual) | imported | provider_verified
  balance_source  TEXT NOT NULL DEFAULT 'recorded'
                    CHECK (balance_source IN ('recorded','imported','provider_verified')),
  verified_at     TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_accounts_user ON accounts(user_id);

-- --------------------------------------------------------- transactions
CREATE TABLE IF NOT EXISTS transactions (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id        TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  category_id       TEXT REFERENCES categories(id) ON DELETE SET NULL,
  type              TEXT NOT NULL CHECK (type IN ('income','expense')),
  amount            INTEGER NOT NULL CHECK (amount > 0),
  description       TEXT NOT NULL,
  payment_method    TEXT,
  note              TEXT,
  occurred_at       TEXT NOT NULL,          -- local wall-clock time (Asia/Jakarta default)
  timezone          TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  status            TEXT NOT NULL DEFAULT 'completed'
                      CHECK (status IN ('draft','pending','completed','failed','cancelled')),
  is_internal_transfer INTEGER NOT NULL DEFAULT 0,
  transfer_id       TEXT,
  receipt_file_id   TEXT,
  client_request_id TEXT,                  -- idempotency at record level
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_user_status ON transactions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_tx_client_req ON transactions(user_id, client_request_id);

-- --------------------------------------------- transaction_status_history
CREATE TABLE IF NOT EXISTS transaction_status_history (
  id             TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_status    TEXT,
  to_status      TEXT NOT NULL,
  reason         TEXT,
  actor          TEXT NOT NULL DEFAULT 'user',
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tsh_tx ON transaction_status_history(transaction_id);

-- ------------------------------------------------------------- transfers
CREATE TABLE IF NOT EXISTS transfers (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  to_account_id   TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  amount         INTEGER NOT NULL CHECK (amount > 0),
  description    TEXT,
  occurred_at    TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'completed'
                   CHECK (status IN ('draft','pending','completed','failed','cancelled')),
  client_request_id TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  CHECK (from_account_id <> to_account_id)
);
CREATE INDEX IF NOT EXISTS idx_transfers_user ON transfers(user_id, occurred_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_transfers_client_req
  ON transfers(user_id, client_request_id) WHERE client_request_id IS NOT NULL;

-- --------------------------------------------------------------- refunds
CREATE TABLE IF NOT EXISTS refunds (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_tx_id  TEXT NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  amount          INTEGER NOT NULL CHECK (amount > 0),
  reason          TEXT,
  reference       TEXT,
  source          TEXT NOT NULL DEFAULT 'manual'
                    CHECK (source IN ('manual','provider_verified')),
  occurred_at     TEXT NOT NULL,
  client_request_id TEXT,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_refunds_user ON refunds(user_id);
CREATE INDEX IF NOT EXISTS idx_refunds_original ON refunds(original_tx_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_client_req
  ON refunds(user_id, client_request_id) WHERE client_request_id IS NOT NULL;

-- --------------------------------------------------------------- budgets
CREATE TABLE IF NOT EXISTS budgets (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  amount      INTEGER NOT NULL CHECK (amount > 0),
  period      TEXT NOT NULL CHECK (period IN ('weekly','monthly','custom')),
  start_date  TEXT NOT NULL,                 -- YYYY-MM-DD, inclusive
  end_date    TEXT NOT NULL,                 -- YYYY-MM-DD, inclusive
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  alert_50    INTEGER NOT NULL DEFAULT 1,
  alert_80    INTEGER NOT NULL DEFAULT 1,
  alert_100   INTEGER NOT NULL DEFAULT 1,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_budgets_user ON budgets(user_id, start_date);

-- --------------------------------------------------------- reconciliations
CREATE TABLE IF NOT EXISTS reconciliations (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id     TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  recorded_balance INTEGER NOT NULL,
  external_balance INTEGER NOT NULL,
  difference     INTEGER NOT NULL,
  note           TEXT,
  status         TEXT NOT NULL DEFAULT 'completed'
                   CHECK (status IN ('pending','completed','cancelled')),
  confirmed_at   TEXT NOT NULL,
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recon_user ON reconciliations(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reconciliation_adjustments (
  id               TEXT PRIMARY KEY,
  reconciliation_id TEXT NOT NULL REFERENCES reconciliations(id) ON DELETE RESTRICT,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id       TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  amount           INTEGER NOT NULL,        -- signed; + or -
  reason           TEXT NOT NULL,
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recon_adj_recon ON reconciliation_adjustments(reconciliation_id);

-- ------------------------------------------------------------ audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id   TEXT NOT NULL,
  action      TEXT NOT NULL,
  summary     TEXT NOT NULL,
  metadata    TEXT,                         -- JSON, non-sensitive
  actor       TEXT NOT NULL DEFAULT 'user',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

-- ------------------------------------------------------- idempotency keys
CREATE TABLE IF NOT EXISTS idempotency_keys (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key         TEXT NOT NULL,
  endpoint    TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  UNIQUE(user_id, key, endpoint)
);

-- ------------------------------------------- forward-looking tables (V2+)
CREATE TABLE IF NOT EXISTS recurring_transactions (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id   TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  category_id  TEXT REFERENCES categories(id) ON DELETE SET NULL,
  type         TEXT NOT NULL CHECK (type IN ('income','expense')),
  amount       INTEGER NOT NULL CHECK (amount > 0),
  description  TEXT NOT NULL,
  frequency    TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly','yearly')),
  start_date   TEXT NOT NULL,
  end_date     TEXT,
  next_run_date TEXT NOT NULL,
  is_paused    INTEGER NOT NULL DEFAULT 0,
  is_cancelled INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recurring_execution_logs (
  id           TEXT PRIMARY KEY,
  recurring_id TEXT NOT NULL REFERENCES recurring_transactions(id) ON DELETE RESTRICT,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheduled_for TEXT NOT NULL,
  transaction_id TEXT,
  status       TEXT NOT NULL CHECK (status IN ('executed','skipped','failed')),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  target_amount INTEGER NOT NULL CHECK (target_amount > 0),
  target_date   TEXT,
  is_archived   INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_contributions (
  id       TEXT PRIMARY KEY,
  goal_id  TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE RESTRICT,
  user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount   INTEGER NOT NULL CHECK (amount > 0),
  note     TEXT,
  kind     TEXT NOT NULL DEFAULT 'tracked'
             CHECK (kind IN ('tracked','verified_transfer')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id        TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  budget_alerts  INTEGER NOT NULL DEFAULT 1,
  bill_reminders INTEGER NOT NULL DEFAULT 1,
  weekly_summary INTEGER NOT NULL DEFAULT 1,
  quiet_hours    TEXT,
  updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT,
  dedupe_key TEXT NOT NULL,
  read_at    TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, dedupe_key)
);

CREATE TABLE IF NOT EXISTS user_consents (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     TEXT NOT NULL,
  granted     INTEGER NOT NULL,
  granted_at  TEXT,
  revoked_at  TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS connected_integrations (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider     TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('connected','revoked','error')),
  scopes       TEXT,
  last_sync_at TEXT,
  created_at   TEXT NOT NULL,
  UNIQUE(user_id, provider)
);

CREATE TABLE IF NOT EXISTS audit_logs_admin (
  id         TEXT PRIMARY KEY,
  actor_id   TEXT NOT NULL,
  action     TEXT NOT NULL,
  summary    TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS data_export_jobs (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL CHECK (status IN ('queued','processing','ready','expired','failed')),
  file_path  TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status      TEXT NOT NULL CHECK (status IN ('requested','scheduled','completed','cancelled')),
  requested_at TEXT NOT NULL,
  scheduled_at TEXT,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject    TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('open','in_progress','resolved','closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan         TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','premium')),
  status       TEXT NOT NULL DEFAULT 'active',
  renews_at    TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trusted_devices (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  trusted_at  TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  UNIQUE(user_id, fingerprint)
);

CREATE TABLE IF NOT EXISTS security_events (
  id         TEXT PRIMARY KEY,
  user_id    TEXT REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  severity   TEXT NOT NULL CHECK (severity IN ('low','medium','high')),
  detail     TEXT,
  created_at TEXT NOT NULL
);
