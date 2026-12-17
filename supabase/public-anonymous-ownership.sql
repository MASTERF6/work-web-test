-- NOVA public-link workspace with anonymous ownership (v1)
-- Run once in Supabase SQL Editor AFTER secure-workspace.sql.
-- Anonymous sign-ins must be enabled in Supabase Authentication settings.
-- Supabase anonymous users receive the authenticated database role.

alter table public.projects add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.project_updates add column if not exists owner_id uuid references auth.users(id) on delete set null;

alter table public.projects enable row level security;
alter table public.project_updates enable row level security;

-- Remove workspace-member policies from the two app data tables.
do $$
declare pol record;
begin
 for pol in select schemaname,tablename,policyname from pg_policies
  where schemaname='public' and tablename in ('projects','project_updates')
 loop execute format('drop policy if exists %I on %I.%I',pol.policyname,pol.schemaname,pol.tablename);
 end loop;
end $$;

-- All anonymous visitors can read shared data; mutations require ownership.
create policy "NOVA public read projects" on public.projects
for select to authenticated using (true);
create policy "NOVA owners insert projects" on public.projects
for insert to authenticated with check (owner_id = auth.uid());
create policy "NOVA owners update projects" on public.projects
for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "NOVA owners delete projects" on public.projects
for delete to authenticated using (owner_id = auth.uid());

create policy "NOVA public read project updates" on public.project_updates
for select to authenticated using (true);
create policy "NOVA owners insert project updates" on public.project_updates
for insert to authenticated with check (
 owner_id = auth.uid() and exists (
  select 1 from public.projects p where p.id = project_id
 )
);
create policy "NOVA owners update project updates" on public.project_updates
for update to authenticated using (owner_id = auth.uid()) with check (
 owner_id = auth.uid() and exists (
  select 1 from public.projects p where p.id = project_id
 )
);
create policy "NOVA owners delete project updates" on public.project_updates
for delete to authenticated using (owner_id = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.projects, public.project_updates to authenticated;

-- Private One Pager files; frontend creates temporary signed URLs.
-- Path format: anonymous-user-uuid/report-uuid/filename.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('one-pagers','one-pagers',false,15728640,array[
 'application/pdf','application/vnd.ms-powerpoint',
 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
 'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 'image/png','image/jpeg'
]) on conflict (id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Workspace members read One Pagers" on storage.objects;
drop policy if exists "Workspace members upload One Pagers" on storage.objects;
drop policy if exists "Workspace managers delete One Pagers" on storage.objects;
drop policy if exists "NOVA authenticated read One Pagers" on storage.objects;
drop policy if exists "NOVA owners upload One Pagers" on storage.objects;
drop policy if exists "NOVA owners update One Pagers" on storage.objects;
drop policy if exists "NOVA owners delete One Pagers" on storage.objects;

create policy "NOVA authenticated read One Pagers" on storage.objects
for select to authenticated using (bucket_id='one-pagers');
create policy "NOVA owners upload One Pagers" on storage.objects
for insert to authenticated with check (bucket_id='one-pagers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "NOVA owners update One Pagers" on storage.objects
for update to authenticated using (bucket_id='one-pagers' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id='one-pagers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "NOVA owners delete One Pagers" on storage.objects
for delete to authenticated using (bucket_id='one-pagers' and (storage.foldername(name))[1] = auth.uid()::text);
