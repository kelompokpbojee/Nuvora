-- NUVORA — Tahap 5 (Supabase/PostgreSQL)
alter table public.notification_preferences
  add column if not exists unusual_expense boolean not null default true,
  add column if not exists saving_reminder boolean not null default true,
  add column if not exists sync_status boolean not null default true,
  add column if not exists frequency text not null default 'harian',
  add column if not exists quiet_start text,
  add column if not exists quiet_end text;

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  period text not null,
  requests integer not null default 0,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  cost_estimate integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, period)
);

create table if not exists public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  answer text not null,
  basis text,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_req_user on public.ai_requests(user_id, created_at desc);

alter table public.ai_usage enable row level security;
alter table public.ai_requests enable row level security;

do $$
declare t text;
begin
  for t in select unnest(array['ai_usage','ai_requests'])
  loop
    execute format('drop policy if exists "nuvora_own_%I" on public.%I', t, t);
    execute format(
      'create policy "nuvora_own_%I" on public.%I for all ' ||
      'using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t
    );
  end loop;
end $$;

grant select, insert, update, delete on public.ai_usage, public.ai_requests to authenticated;
