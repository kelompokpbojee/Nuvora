-- NUVORA — Tahap 4 (Supabase/PostgreSQL)
-- Jalankan setelah migration.sql dan migration-stage3.sql.

alter table public.transactions add column if not exists version integer not null default 1;

create table if not exists public.observability_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null,
  message text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists idx_obs_created on public.observability_events(created_at desc);

create table if not exists public.sync_operations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  kind text not null,
  status text not null check (status in ('pending','synced','conflict','failed')),
  result_json jsonb,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists idx_sync_user on public.sync_operations(user_id, status);

alter table public.observability_events enable row level security;
alter table public.sync_operations enable row level security;

do $$
declare t text;
begin
  for t in select unnest(array['observability_events','sync_operations'])
  loop
    execute format('drop policy if exists "nuvora_own_%I" on public.%I', t, t);
    execute format(
      'create policy "nuvora_own_%I" on public.%I for all ' ||
      'using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t
    );
  end loop;
end $$;

grant select, insert, update, delete on public.observability_events, public.sync_operations to authenticated;
