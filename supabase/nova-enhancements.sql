-- NOVA enhancements: shared activity log for anonymous-link workspace
-- Run once in Supabase SQL Editor. Anonymous users have the authenticated database role.
create table if not exists public.activity_logs (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 action text not null,
 entity_type text not null check(entity_type in ('project','report','workspace')),
 entity_id uuid,
 summary text not null default '',
 created_at timestamptz not null default now()
);
create index if not exists activity_logs_created_idx on public.activity_logs(created_at desc);
create index if not exists activity_logs_owner_idx on public.activity_logs(owner_id,created_at desc);
alter table public.activity_logs enable row level security;
drop policy if exists "Anyone can read activity logs" on public.activity_logs;
create policy "Anyone can read activity logs" on public.activity_logs
 for select to authenticated using(true);
drop policy if exists "Owners create activity logs" on public.activity_logs;
create policy "Owners create activity logs" on public.activity_logs
 for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists "Owners delete activity logs" on public.activity_logs;
create policy "Owners delete activity logs" on public.activity_logs
 for delete to authenticated using(owner_id=auth.uid());
revoke all on public.activity_logs from anon;
grant select,insert,delete on public.activity_logs to authenticated;
