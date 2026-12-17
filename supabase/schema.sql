-- NOVA secure shared-workspace foundation (v2)
-- Run in Supabase SQL Editor as project owner. Never expose service_role keys.
-- After creating the first Auth user, run supabase/bootstrap-first-admin.sql.

create extension if not exists pgcrypto;
create table if not exists public.workspaces (
 id uuid primary key default gen_random_uuid(),
 name text not null default 'NOVA Improvement Workspace',
 created_at timestamptz not null default now()
);
insert into public.workspaces(name) select 'NOVA Improvement Workspace'
where not exists(select 1 from public.workspaces);

-- Create the application tables when this is a genuinely fresh Supabase project.
-- Existing tables are left intact; the ALTER statements below fill in app columns.
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 title text not null default 'Untitled project',
 owner_id uuid references auth.users(id) on delete set null,
 workspace_id uuid references public.workspaces(id) on delete cascade,
 data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.project_updates (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete restrict,
 project_title text not null default '',
 owner_id uuid references auth.users(id) on delete set null,
 type text not null default 'highlight',
 title text not null default 'Weekly report',
 workspace_id uuid references public.workspaces(id) on delete cascade,
 data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);


create table if not exists public.workspace_members (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('admin','manager','member')),
 display_name text not null default '',
 department text not null default '',
 created_at timestamptz not null default now(),
 primary key(workspace_id,user_id)
);

alter table public.projects add column if not exists title text not null default 'Untitled project';
alter table public.projects add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.projects add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
alter table public.projects add column if not exists data jsonb not null default '{}'::jsonb;
alter table public.projects add column if not exists updated_at timestamptz not null default now();
alter table public.project_updates add column if not exists project_id uuid references public.projects(id) on delete restrict;
alter table public.project_updates add column if not exists project_title text not null default '';
alter table public.project_updates add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.project_updates add column if not exists type text not null default 'highlight';
alter table public.project_updates add column if not exists title text not null default 'Weekly report';
alter table public.project_updates add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
alter table public.project_updates add column if not exists data jsonb not null default '{}'::jsonb;
alter table public.project_updates add column if not exists approval_status text not null default 'Pending'
 check(approval_status in ('Pending','Approved','Revision Requested'));
alter table public.project_updates add column if not exists approval_note text not null default '';
alter table public.project_updates add column if not exists reviewed_by uuid references auth.users(id);
alter table public.project_updates add column if not exists reviewed_at timestamptz;

-- Attach pre-existing records to the initial workspace. Access remains blocked
-- until a user is explicitly added to workspace_members.
update public.projects set workspace_id=(select id from public.workspaces order by created_at asc limit 1)
where workspace_id is null;
update public.project_updates u set workspace_id=(select id from public.workspaces order by created_at asc limit 1)
where u.workspace_id is null;

create index if not exists projects_workspace_idx on public.projects(workspace_id,created_at desc);
create index if not exists updates_workspace_idx on public.project_updates(workspace_id,created_at desc);
create index if not exists members_user_idx on public.workspace_members(user_id);

create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.workspace_members m
 where m.workspace_id=target_workspace and m.user_id=auth.uid());
$$;
create or replace function public.has_workspace_role(target_workspace uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.workspace_members m
 where m.workspace_id=target_workspace and m.user_id=auth.uid() and m.role=any(allowed_roles));
$$;
revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.has_workspace_role(uuid,text[]) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_role(uuid,text[]) to authenticated;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_updates enable row level security;

drop policy if exists "Anyone can view projects" on public.projects;
drop policy if exists "Owners create projects" on public.projects;
drop policy if exists "Owners update projects" on public.projects;
drop policy if exists "Owners delete projects" on public.projects;
drop policy if exists "Anyone can view updates" on public.project_updates;
drop policy if exists "Owners create updates" on public.project_updates;
drop policy if exists "Owners delete updates" on public.project_updates;

-- Remove any leftover policies on these application tables. RLS policies are OR-combined,
-- so an older permissive policy must not survive the migration.
do $$
declare pol record;
begin
 for pol in select schemaname,tablename,policyname from pg_policies
  where schemaname='public' and tablename in ('workspaces','workspace_members','projects','project_updates')
 loop
  execute format('drop policy if exists %I on %I.%I',pol.policyname,pol.schemaname,pol.tablename);
 end loop;
end $$;

drop policy if exists "Workspace members read workspace" on public.workspaces;
create policy "Workspace members read workspace" on public.workspaces
for select to authenticated using(public.is_workspace_member(id));
drop policy if exists "Members read workspace directory" on public.workspace_members;
create policy "Members read workspace directory" on public.workspace_members
for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists "Admins manage workspace members" on public.workspace_members;
create policy "Admins manage workspace members" on public.workspace_members
for all to authenticated using(public.has_workspace_role(workspace_id,array['admin']))
with check(public.has_workspace_role(workspace_id,array['admin']));

drop policy if exists "Workspace members read projects" on public.projects;
create policy "Workspace members read projects" on public.projects
for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists "Members create projects" on public.projects;
create policy "Members create projects" on public.projects
for insert to authenticated with check(
 public.has_workspace_role(workspace_id,array['admin','manager','member']) and owner_id=auth.uid()
);
drop policy if exists "Members update projects" on public.projects;
create policy "Members update projects" on public.projects
for update to authenticated using(public.has_workspace_role(workspace_id,array['admin','manager','member']))
with check(public.has_workspace_role(workspace_id,array['admin','manager','member']));
drop policy if exists "Managers and admins delete projects" on public.projects;
create policy "Managers and admins delete projects" on public.projects
for delete to authenticated using(public.has_workspace_role(workspace_id,array['admin','manager']));

drop policy if exists "Workspace members read updates" on public.project_updates;
create policy "Workspace members read updates" on public.project_updates
for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists "Members create updates" on public.project_updates;
create policy "Members create updates" on public.project_updates
for insert to authenticated with check(
 public.has_workspace_role(workspace_id,array['admin','manager','member']) and owner_id=auth.uid()
 and exists(
  select 1 from public.projects p
  where p.id=public.project_updates.project_id
    and p.workspace_id=public.project_updates.workspace_id
 )
);
drop policy if exists "Members update updates" on public.project_updates;
create policy "Members update updates" on public.project_updates
for update to authenticated using(public.has_workspace_role(workspace_id,array['admin','manager','member']))
with check(public.has_workspace_role(workspace_id,array['admin','manager','member']));
drop policy if exists "Managers and admins delete updates" on public.project_updates;
create policy "Managers and admins delete updates" on public.project_updates
for delete to authenticated using(public.has_workspace_role(workspace_id,array['admin','manager']));

-- Prevent non-managers from changing approval metadata.
create or replace function public.guard_update_approval_fields()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if (new.approval_status is distinct from old.approval_status
  or new.approval_note is distinct from old.approval_note
  or new.reviewed_by is distinct from old.reviewed_by
  or new.reviewed_at is distinct from old.reviewed_at)
  and not public.has_workspace_role(old.workspace_id,array['admin','manager']) then
  raise exception 'Only managers or admins can review One Pager reports';
 end if;
 if new.approval_status in ('Approved','Revision Requested') then
  new.reviewed_by=auth.uid(); new.reviewed_at=now();
 end if;
 return new;
end; $$;
drop trigger if exists guard_update_approval_fields on public.project_updates;
create trigger guard_update_approval_fields before update on public.project_updates
for each row execute function public.guard_update_approval_fields();

-- Private One Pager bucket. Object path: workspace_uuid/project_uuid/report_uuid/file.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('one-pagers','one-pagers',false,15728640,array[
'application/pdf','application/vnd.ms-powerpoint',
'application/vnd.openxmlformats-officedocument.presentationml.presentation',
'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
'image/png','image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Owners upload own one pagers" on storage.objects;
drop policy if exists "Public read one pagers" on storage.objects;
drop policy if exists "Owners delete own one pagers" on storage.objects;
drop policy if exists "Workspace members read One Pagers" on storage.objects;
create policy "Workspace members read One Pagers" on storage.objects
for select to authenticated using(bucket_id='one-pagers'
 and public.is_workspace_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "Workspace members upload One Pagers" on storage.objects;
create policy "Workspace members upload One Pagers" on storage.objects
for insert to authenticated with check(bucket_id='one-pagers'
 and public.has_workspace_role(((storage.foldername(name))[1])::uuid,array['admin','manager','member']));
drop policy if exists "Workspace managers delete One Pagers" on storage.objects;
create policy "Workspace managers delete One Pagers" on storage.objects
for delete to authenticated using(bucket_id='one-pagers'
 and public.has_workspace_role(((storage.foldername(name))[1])::uuid,array['admin','manager']));

revoke all on public.workspaces,public.workspace_members,public.projects,public.project_updates from anon;
grant select on public.workspaces,public.workspace_members to authenticated;
grant select,insert,update,delete on public.projects,public.project_updates to authenticated;
grant usage on schema public to authenticated;
