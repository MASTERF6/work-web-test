-- NOVA public workspace with private ownership (anonymous visitors, no login UI)
-- Run once in Supabase SQL Editor after secure-workspace.sql.
-- Visitors are silently signed in with Supabase Anonymous Auth by app.js.
-- Public can read all records; only the creator can edit/delete their records.

create extension if not exists pgcrypto;

create or replace function public.nova_default_workspace_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from public.workspaces order by created_at asc limit 1;
$$;
revoke all on function public.nova_default_workspace_id() from public;
grant execute on function public.nova_default_workspace_id() to anon, authenticated;

alter table public.projects
  add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.project_updates
  add column if not exists owner_id uuid references auth.users(id) on delete set null;

alter table public.projects alter column workspace_id set default public.nova_default_workspace_id();
alter table public.project_updates alter column workspace_id set default public.nova_default_workspace_id();
alter table public.projects alter column id set default gen_random_uuid();
alter table public.project_updates alter column id set default gen_random_uuid();

create index if not exists projects_owner_idx on public.projects(owner_id);
create index if not exists project_updates_owner_idx on public.project_updates(owner_id);
create index if not exists project_updates_project_idx on public.project_updates(project_id);

alter table public.projects enable row level security;
alter table public.project_updates enable row level security;

-- Remove every previous policy on these two tables so permissive policies
-- cannot accidentally override the ownership rules below.
do $$
declare pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname='public' and tablename in ('projects','project_updates')
  loop
    execute format('drop policy if exists %I on %I.%I',
      pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

create policy "NOVA public read projects" on public.projects
for select to anon, authenticated using (true);

create policy "NOVA owners create projects" on public.projects
for insert to authenticated
with check (
  owner_id = auth.uid()
  and workspace_id = public.nova_default_workspace_id()
);

create policy "NOVA owners update projects" on public.projects
for update to authenticated
using (owner_id = auth.uid())
with check (
  owner_id = auth.uid()
  and workspace_id = public.nova_default_workspace_id()
);

create policy "NOVA owners delete projects" on public.projects
for delete to authenticated
using (
  owner_id = auth.uid()
  and not exists (
    select 1 from public.project_updates u
    where u.project_id = projects.id
      and u.owner_id is distinct from auth.uid()
  )
);

create policy "NOVA public read updates" on public.project_updates
for select to anon, authenticated using (true);

create policy "NOVA owners create updates" on public.project_updates
for insert to authenticated
with check (
  owner_id = auth.uid()
  and workspace_id = public.nova_default_workspace_id()
  and exists (select 1 from public.projects p where p.id = project_updates.project_id)
);

create policy "NOVA owners update updates" on public.project_updates
for update to authenticated
using (owner_id = auth.uid())
with check (
  owner_id = auth.uid()
  and workspace_id = public.nova_default_workspace_id()
  and exists (select 1 from public.projects p where p.id = project_updates.project_id)
);

create policy "NOVA owners delete updates" on public.project_updates
for delete to authenticated
using (owner_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select on public.projects, public.project_updates to anon, authenticated;
grant insert, update, delete on public.projects, public.project_updates to authenticated;

-- One Pager files are publicly viewable with the public workspace,
-- but only the anonymous identity that uploaded a file may replace/delete it.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'one-pagers', 'one-pagers', true, 15728640,
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png', 'image/jpeg'
  ]
)
on conflict (id) do update
set public=true, file_size_limit=15728640, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Workspace members read One Pagers" on storage.objects;
drop policy if exists "Workspace members upload One Pagers" on storage.objects;
drop policy if exists "Workspace managers delete One Pagers" on storage.objects;
drop policy if exists "NOVA owners upload One Pagers" on storage.objects;
drop policy if exists "NOVA owners update One Pagers" on storage.objects;
drop policy if exists "NOVA owners delete One Pagers" on storage.objects;

create policy "NOVA owners upload One Pagers" on storage.objects
for insert to authenticated
with check (
  bucket_id='one-pagers'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "NOVA owners update One Pagers" on storage.objects
for update to authenticated
using (
  bucket_id='one-pagers'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id='one-pagers'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "NOVA owners delete One Pagers" on storage.objects
for delete to authenticated
using (
  bucket_id='one-pagers'
  and (storage.foldername(name))[1] = auth.uid()::text
);
