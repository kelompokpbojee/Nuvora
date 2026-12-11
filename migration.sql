-- NUVORA — Supabase/PostgreSQL migration (production schema)
-- Jalankan di SQL Editor Supabase sebelum mengaktifkan NUVORA_DB_DRIVER=supabase.
--
-- Prinsip:
--   * Semua uang = bigint (integer Rupiah). Tidak ada float.
--   * Setiap tabel milik user mengaktifkan RLS dengan auth.uid() = user_id.
--   * Operasi keuangan majemuk terjadi di fungsi SECURITY DEFINER dengan
--     validasi auth.uid() di dalam fungsi (bukan hanya di client).
--   * Service-role key HANYA dipakai di server.

create extension if not exists pgcrypto;

-- --------------------------------------------------------------- profiles
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  financial_goal text,
  onboarded boolean not null default false,
  balance_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------- categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null default 'expense' check (kind in ('expense','income','both')),
  icon text not null default 'circle',
  color text not null default '#20B486',
  is_system boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name, kind)
);

-- --------------------------------------------------------------- accounts
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash','bank','ewallet','savings','custom')),
  opening_balance bigint not null default 0,
  currency text not null default 'IDR',
  institution text,
  note text,
  is_archived boolean not null default false,
  balance_source text not null default 'recorded'
    check (balance_source in ('recorded','imported','provider_verified')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_accounts_user on public.accounts(user_id);

-- ----------------------------------------------------------- transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income','expense')),
  amount bigint not null check (amount > 0),
  description text not null,
  payment_method text,
  note text,
  occurred_at timestamptz not null,
  timezone text not null default 'Asia/Jakarta',
  status text not null default 'completed'
    check (status in ('draft','pending','completed','failed','cancelled')),
  is_internal_transfer boolean not null default false,
  transfer_id uuid,
  receipt_file_id uuid,
  client_request_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tx_user_date on public.transactions(user_id, occurred_at desc);
create index if not exists idx_tx_user_status on public.transactions(user_id, status);
create index if not exists idx_tx_account on public.transactions(account_id);
create unique index if not exists uq_tx_client_req on public.transactions(user_id, client_request_id)
  where client_request_id is not null;

-- --------------------------------------------- transaction_status_history
create table if not exists public.transaction_status_history (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  from_status text,
  to_status text not null,
  reason text,
  actor text not null default 'user',
  created_at timestamptz not null default now()
);
create index if not exists idx_tsh_tx on public.transaction_status_history(transaction_id);

-- --------------------------------------------------------------- transfers
create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid not null references public.accounts(id) on delete restrict,
  amount bigint not null check (amount > 0),
  description text,
  occurred_at timestamptz not null,
  status text not null default 'completed'
    check (status in ('draft','pending','completed','failed','cancelled')),
  client_request_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);
create unique index if not exists uq_transfer_client_req on public.transfers(user_id, client_request_id)
  where client_request_id is not null;

-- ----------------------------------------------------------------- refunds
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  original_tx_id uuid not null references public.transactions(id) on delete restrict,
  amount bigint not null check (amount > 0),
  reason text,
  reference text,
  source text not null default 'manual' check (source in ('manual','provider_verified')),
  occurred_at timestamptz not null,
  client_request_id text,
  created_at timestamptz not null default now()
);
create unique index if not exists uq_refund_client_req on public.refunds(user_id, client_request_id)
  where client_request_id is not null;

-- ----------------------------------------------------------------- budgets
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount bigint not null check (amount > 0),
  period text not null check (period in ('weekly','monthly','custom')),
  start_date date not null,
  end_date date not null,
  category_id uuid references public.categories(id) on delete set null,
  alert_50 boolean not null default true,
  alert_80 boolean not null default true,
  alert_100 boolean not null default true,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- --------------------------------------------------------- reconciliations
create table if not exists public.reconciliations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  recorded_balance bigint not null,
  external_balance bigint not null,
  difference bigint not null,
  note text,
  status text not null default 'completed' check (status in ('pending','completed','cancelled')),
  confirmed_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reconciliation_adjustments (
  id uuid primary key default gen_random_uuid(),
  reconciliation_id uuid not null references public.reconciliations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  amount bigint not null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------- audit
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  summary text not null,
  metadata jsonb,
  actor text not null default 'user',
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_user on public.audit_logs(user_id, created_at desc);

-- ------------------------------------------------------------- idempotency
create table if not exists public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  endpoint text not null,
  result_json jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, key, endpoint)
);

-- ------------------------------------------------- forward-looking tables
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  budget_alerts boolean not null default true,
  bill_reminders boolean not null default true,
  weekly_summary boolean not null default true,
  quiet_hours text,
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create table if not exists public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null,
  granted boolean not null,
  granted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.connected_integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  status text not null check (status in ('connected','revoked','error')),
  scopes text,
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_amount bigint not null check (target_amount > 0),
  target_date date,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.savings_goals(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount bigint not null check (amount > 0),
  note text,
  kind text not null default 'tracked' check (kind in ('tracked','verified_transfer')),
  created_at timestamptz not null default now()
);

create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income','expense')),
  amount bigint not null check (amount > 0),
  description text not null,
  frequency text not null check (frequency in ('daily','weekly','monthly','yearly')),
  start_date date not null,
  end_date date,
  next_run_date date not null,
  is_paused boolean not null default false,
  is_cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recurring_execution_logs (
  id uuid primary key default gen_random_uuid(),
  recurring_id uuid not null references public.recurring_transactions(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_for date not null,
  transaction_id uuid,
  status text not null check (status in ('executed','skipped','failed')),
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('requested','scheduled','completed','cancelled')),
  requested_at timestamptz not null,
  scheduled_at timestamptz,
  completed_at timestamptz
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  status text not null check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','premium')),
  status text not null default 'active',
  renews_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  fingerprint text not null,
  trusted_at timestamptz not null,
  last_used_at timestamptz not null,
  unique (user_id, fingerprint)
);

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null,
  severity text not null check (severity in ('low','medium','high')),
  detail text,
  created_at timestamptz not null default now()
);

create table if not exists public.data_export_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('queued','processing','ready','expired','failed')),
  file_path text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
-- Helper: aktifkan RLS dan policy ownership untuk semua tabel user-owned.
do $$
declare t text;
begin
  for t in
    select unnest(array[
      'profiles','categories','accounts','transactions','transaction_status_history',
      'transfers','refunds','budgets','reconciliations','reconciliation_adjustments',
      'audit_logs','idempotency_keys','notification_preferences','notification_logs',
      'user_consents','connected_integrations','savings_goals','savings_contributions',
      'recurring_transactions','recurring_execution_logs','account_deletion_requests',
      'support_tickets','subscriptions','trusted_devices','security_events','data_export_jobs'
    ])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'drop policy if exists "nuvora_own_%I" on public.%I', t, t
    );
    execute format(
      'create policy "nuvora_own_%I" on public.%I for all ' ||
      'using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t
    );
  end loop;
end $$;

-- ------------------------------------------------- signup bootstrap trigger
create or replace function public.nuvora_on_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name, created_at, updated_at)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), now(), now());

  insert into public.notification_preferences (user_id, updated_at)
  values (new.id, now());

  insert into public.subscriptions (id, user_id, created_at, updated_at)
  values (gen_random_uuid(), new.id, now(), now());

  insert into public.categories (id, user_id, name, kind, icon, color, is_system, created_at, updated_at)
  select gen_random_uuid(), new.id, x.name, x.kind, x.icon, x.color, true, now(), now()
  from (values
    ('Makanan & Minuman','expense','utensils','#E6A23C'),
    ('Transportasi','expense','car','#142B45'),
    ('Belanja','expense','shopping-bag','#20B486'),
    ('Hiburan','expense','gamepad','#8B5CF6'),
    ('Pendidikan','expense','book','#3B82F6'),
    ('Tagihan','expense','receipt','#E45B65'),
    ('Kesehatan','expense','heart','#EC4899'),
    ('Kebutuhan sehari-hari','expense','home','#0EA5E9'),
    ('Lainnya','expense','circle','#718096'),
    ('Gaji','income','wallet','#20B486'),
    ('Pemasukan lainnya','income','plus','#20B486')
  ) as x(name, kind, icon, color);

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.nuvora_on_user_created();

-- ------------------------------------------------------ saldo (deterministik)
create or replace function public.nuvora_account_balance(p_account uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance bigint;
begin
  select opening_balance into v_balance
  from public.accounts
  where id = p_account and user_id = auth.uid();
  if not found then raise exception 'Akun tidak ditemukan'; end if;

  select v_balance + coalesce(sum(case when type = 'income' then amount else -amount end), 0)
  into v_balance
  from public.transactions
  where account_id = p_account and user_id = auth.uid()
    and status = 'completed' and is_internal_transfer = false;

  select v_balance + coalesce(sum(r.amount), 0)
  into v_balance
  from public.refunds r
  join public.transactions t on t.id = r.original_tx_id
  where t.account_id = p_account and t.user_id = auth.uid()
    and t.type = 'expense' and t.status = 'completed'
    and r.user_id = auth.uid();

  select v_balance + coalesce(sum(case when from_account_id = p_account then -amount else amount end), 0)
  into v_balance
  from public.transfers
  where user_id = auth.uid() and status = 'completed'
    and (from_account_id = p_account or to_account_id = p_account);

  select v_balance + coalesce(sum(amount), 0)
  into v_balance
  from public.reconciliation_adjustments
  where account_id = p_account and user_id = auth.uid();

  return v_balance;
end $$;

-- ------------------------------------------- RPC: transfer internal (atomik)
create or replace function public.nuvora_create_transfer(
  p_from uuid, p_to uuid, p_amount bigint, p_description text,
  p_occurred_at timestamptz, p_client_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if p_from = p_to then raise exception 'Akun sumber dan tujuan harus berbeda'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal tidak valid'; end if;
  if not exists (select 1 from public.accounts where id = p_from and user_id = auth.uid())
     or not exists (select 1 from public.accounts where id = p_to and user_id = auth.uid()) then
    raise exception 'Akun tidak ditemukan';
  end if;
  if p_client_key is not null and exists (
    select 1 from public.transfers where user_id = auth.uid() and client_request_id = p_client_key
  ) then
    raise exception 'Transfer dengan kunci ini sudah diproses' using errcode = '23505';
  end if;

  insert into public.transfers
    (id,user_id,from_account_id,to_account_id,amount,description,occurred_at,client_request_id)
  values
    (gen_random_uuid(),auth.uid(),p_from,p_to,p_amount,p_description,p_occurred_at,p_client_key)
  returning id into v_id;

  insert into public.audit_logs (user_id,entity_type,entity_id,action,summary)
  values (auth.uid(),'transfer',v_id::text,'created','Transfer internal ' || p_amount);

  return jsonb_build_object('id', v_id);
end $$;

-- ------------------------------------------------ RPC: refund (atomik)
create or replace function public.nuvora_create_refund(
  p_original_tx uuid, p_amount bigint, p_reason text, p_reference text,
  p_occurred_at timestamptz, p_client_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_tx public.transactions%rowtype; v_refunded bigint;
begin
  select * into v_tx from public.transactions
  where id = p_original_tx and user_id = auth.uid();
  if not found then raise exception 'Transaksi asli tidak ditemukan'; end if;
  if v_tx.status <> 'completed' or v_tx.type <> 'expense' or v_tx.is_internal_transfer then
    raise exception 'Transaksi tidak memenuhi syarat pengembalian dana';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal tidak valid'; end if;

  select coalesce(sum(amount),0) into v_refunded
  from public.refunds where original_tx_id = p_original_tx and user_id = auth.uid();
  if v_refunded + p_amount > v_tx.amount then
    raise exception 'Pengembalian melebihi sisa yang dapat dikembalikan';
  end if;
  if p_client_key is not null and exists (
    select 1 from public.refunds where user_id = auth.uid() and client_request_id = p_client_key
  ) then
    raise exception 'Refund dengan kunci ini sudah diproses' using errcode = '23505';
  end if;

  insert into public.refunds
    (id,user_id,original_tx_id,amount,reason,reference,source,occurred_at,client_request_id)
  values
    (gen_random_uuid(),auth.uid(),p_original_tx,p_amount,p_reason,p_reference,'manual',p_occurred_at,p_client_key)
  returning id into v_id;

  insert into public.audit_logs (user_id,entity_type,entity_id,action,summary)
  values (auth.uid(),'refund',v_id::text,'created','Pengembalian dana ' || p_amount);

  return jsonb_build_object('id', v_id);
end $$;

-- ----------------------------------- RPC: rekonsiliasi + penyesuaian (atomik)
create or replace function public.nuvora_create_reconciliation(
  p_account uuid, p_external bigint, p_note text, p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_recorded bigint; v_diff bigint; v_id uuid;
begin
  if p_external < 0 then raise exception 'Saldo eksternal tidak valid'; end if;
  v_recorded := public.nuvora_account_balance(p_account);
  v_diff := p_external - v_recorded;

  insert into public.reconciliations
    (id,user_id,account_id,recorded_balance,external_balance,difference,note,status,confirmed_at)
  values
    (gen_random_uuid(),auth.uid(),p_account,v_recorded,p_external,v_diff,p_note,'completed',now())
  returning id into v_id;

  if v_diff <> 0 then
    insert into public.reconciliation_adjustments
      (id,reconciliation_id,user_id,account_id,amount,reason)
    values
      (gen_random_uuid(),v_id,auth.uid(),p_account,v_diff,p_reason);
  end if;

  insert into public.audit_logs (user_id,entity_type,entity_id,action,summary)
  values (auth.uid(),'reconciliation',v_id::text,'confirmed','Rekonsiliasi, penyesuaian ' || v_diff);

  return jsonb_build_object('id', v_id, 'recorded', v_recorded, 'difference', v_diff);
end $$;

-- ------------------------------------------------------ grant (anon + auth)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.nuvora_account_balance(uuid) to authenticated;
grant execute on function public.nuvora_create_transfer(uuid,uuid,bigint,text,timestamptz,text) to authenticated;
grant execute on function public.nuvora_create_refund(uuid,bigint,text,text,timestamptz,text) to authenticated;
grant execute on function public.nuvora_create_reconciliation(uuid,bigint,text,text) to authenticated;
