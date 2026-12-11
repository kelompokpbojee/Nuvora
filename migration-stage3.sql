-- NUVORA — Tahap 3 (Supabase/PostgreSQL)
-- Jalankan setelah migration.sql. RLS aktif otomatis jika toggle di project ON;
-- policy di bawah memastikan kepemilikan tetap terjaga.

create table if not exists public.category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  match_type text not null check (match_type in ('contains','exact','prefix')),
  pattern text not null,
  category_id uuid not null references public.categories(id) on delete cascade,
  priority integer not null default 100,
  is_active boolean not null default true,
  source text not null default 'manual' check (source in ('manual','user_correction')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_rules_user on public.category_rules(user_id, priority);

create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  source text not null default 'csv' check (source in ('csv','provider')),
  status text not null check (status in ('preview','completed','failed','revoked')),
  total_rows integer not null default 0,
  imported_rows integer not null default 0,
  skipped_rows integer not null default 0,
  error_rows integer not null default 0,
  errors_json jsonb,
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_import_user on public.import_batches(user_id, created_at desc);

create table if not exists public.import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.import_batches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  row_number integer not null,
  reason text not null,
  raw text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_import_rows_batch on public.import_rows(batch_id);

-- RLS
do $$
declare t text;
begin
  for t in select unnest(array['category_rules','import_batches','import_rows'])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "nuvora_own_%I" on public.%I', t, t);
    execute format(
      'create policy "nuvora_own_%I" on public.%I for all ' ||
      'using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t
    );
  end loop;
end $$;

grant select, insert, update, delete on public.category_rules, public.import_batches, public.import_rows to authenticated;
