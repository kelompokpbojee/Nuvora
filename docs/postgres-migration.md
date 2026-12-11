# NUVORA — Skema PostgreSQL / Supabase (RLS)

Dokumen ini adalah padanan dari `src/lib/db/migrations/0001_init.sql` untuk
Supabase/PostgreSQL. Jalankan di SQL Editor Supabase sebelum mengarahkan
`store.ts` ke Supabase.

## Catatan penting

- `user_id` bertipe `uuid` dan merujuk ke `auth.users(id)`.
- Semua nominal bertipe `bigint` (integer Rupiah eksak).
- `amount` selain uang (persentase) tetap gunakan `numeric` bila diperlukan.
- Setiap tabel user-owned: `ENABLE ROW LEVEL SECURITY` + policy `auth.uid()`.

```sql
-- Helper policy (dibuat ulang untuk tiap tabel)
-- CREATE POLICY "own" ON <tabel> USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  financial_goal text,
  onboarded boolean NOT NULL DEFAULT false,
  balance_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'expense' CHECK (kind IN ('expense','income','both')),
  icon text NOT NULL DEFAULT 'circle',
  color text NOT NULL DEFAULT '#20B486',
  is_system boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name, kind)
);

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('cash','bank','ewallet','savings','custom')),
  opening_balance bigint NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'IDR',
  institution text,
  note text,
  is_archived boolean NOT NULL DEFAULT false,
  balance_source text NOT NULL DEFAULT 'recorded'
    CHECK (balance_source IN ('recorded','imported','provider_verified')),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('income','expense')),
  amount bigint NOT NULL CHECK (amount > 0),
  description text NOT NULL,
  payment_method text,
  note text,
  occurred_at timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  status text NOT NULL DEFAULT 'completed'
    CHECK (status IN ('draft','pending','completed','failed','cancelled')),
  is_internal_transfer boolean NOT NULL DEFAULT false,
  transfer_id uuid,
  receipt_file_id uuid,
  client_request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_tx_user_date ON transactions(user_id, occurred_at DESC);
CREATE UNIQUE INDEX uq_tx_client_req ON transactions(user_id, client_request_id)
  WHERE client_request_id IS NOT NULL;

CREATE TABLE transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  to_account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  amount bigint NOT NULL CHECK (amount > 0),
  description text,
  occurred_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'completed'
    CHECK (status IN ('draft','pending','completed','failed','cancelled')),
  client_request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_account_id <> to_account_id)
);

CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_tx_id uuid NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  amount bigint NOT NULL CHECK (amount > 0),
  reason text,
  reference text,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','provider_verified')),
  occurred_at timestamptz NOT NULL,
  client_request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_request_id)
);

CREATE TABLE budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0),
  period text NOT NULL CHECK (period IN ('weekly','monthly','custom')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  alert_50 boolean NOT NULL DEFAULT true,
  alert_80 boolean NOT NULL DEFAULT true,
  alert_100 boolean NOT NULL DEFAULT true,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE transaction_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  reason text,
  actor text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  recorded_balance bigint NOT NULL,
  external_balance bigint NOT NULL,
  difference bigint NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'completed',
  confirmed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reconciliation_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reconciliation_id uuid NOT NULL REFERENCES reconciliations(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  amount bigint NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  action text NOT NULL,
  summary text NOT NULL,
  metadata jsonb,
  actor text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_user ON audit_logs(user_id, created_at DESC);

CREATE TABLE idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL,
  endpoint text NOT NULL,
  result_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, key, endpoint)
);
```

## Contoh policy RLS (ulang untuk setiap tabel dengan `user_id`)

```sql
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can access own transactions"
  ON transactions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

## Fungsi keuangan sisi server (disarankan)

Pindahkan operasi saldo, refund, dan transfer ke PostgreSQL RPC/SECURITY
DEFINER dengan `SET search_path` terkunci dan validasi `auth.uid()` di dalam
fungsi. Gunakan `SELECT ... FOR UPDATE` untuk kontrol konkurensi dan constraint
unique pada idempotensi.
