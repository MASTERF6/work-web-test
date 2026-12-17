-- Work Improvement Dashboard schema
-- Run this once in Supabase SQL Editor. Enable Anonymous Sign-ins in Auth settings.
create extension if not exists pgcrypto;
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 project_code text,
 title text not null check (length(trim(title)) > 0),
 description text default '',
 owner_name text default '',
 department text default '',
 priority text not null default 'Medium' check (priority in ('Low','Medium','High')),
 status text not null default 'On Track' check (status in ('On Track','At Risk','Completed','On Hold')),
 start_date date,
 end_date date,
 progress integer not null default 0 check (progress between 0 and 100),
 saving_target text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.project_updates (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 project_title text not null,
 owner_id uuid not null references auth.users(id) on delete cascade,
 type text not null check (type in ('highlight','lowlight','help')),
 title text not null,
 summary text default '',
 file_path text,
 created_at timestamptz not null default now(),
 constraint one_pager_title_matches_project check (length(trim(title)) > 0)
);
create index if not exists projects_created_idx on public.projects(created_at desc);
create index if not exists updates_created_idx on public.project_updates(created_at desc);
alter table public.projects enable row level security;
alter table public.project_updates enable row level security;
drop policy if exists "Anyone can view projects" on public.projects;
create policy "Anyone can view projects" on public.projects for select using (true);
drop policy if exists "Owners create projects" on public.projects;
create policy "Owners create projects" on public.projects for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists "Owners update projects" on public.projects;
create policy "Owners update projects" on public.projects for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "Owners delete projects" on public.projects;
create policy "Owners delete projects" on public.projects for delete to authenticated using (auth.uid() = owner_id);
drop policy if exists "Anyone can view updates" on public.project_updates;
create policy "Anyone can view updates" on public.project_updates for select using (true);
drop policy if exists "Owners create updates" on public.project_updates;
create policy "Owners create updates" on public.project_updates for insert to authenticated with check (
 auth.uid() = owner_id and exists(select 1 from public.projects p where p.id=project_id and p.owner_id=auth.uid() and p.title=project_title and p.title=title)
);
drop policy if exists "Owners delete updates" on public.project_updates;
create policy "Owners delete updates" on public.project_updates for delete to authenticated using (auth.uid() = owner_id);
-- Keep the copied project title synchronized when a project title is edited.
create or replace function public.sync_project_update_title() returns trigger language plpgsql security definer set search_path=public as $$
begin
 update public.project_updates set project_title=new.title, title=new.title where project_id=new.id;
 return new;
end; $$;
drop trigger if exists sync_project_title on public.projects;
create trigger sync_project_title after update of title on public.projects for each row execute function public.sync_project_update_title();
-- Private owner-folder writes; public read is enabled because the bucket is public.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('one-pagers','one-pagers',true,15728640,array['application/pdf','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg'])
on conflict (id) do update set public=true,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Owners upload own one pagers" on storage.objects;
create policy "Owners upload own one pagers" on storage.objects for insert to authenticated with check (bucket_id='one-pagers' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Public read one pagers" on storage.objects;
create policy "Public read one pagers" on storage.objects for select using (bucket_id='one-pagers');
drop policy if exists "Owners delete own one pagers" on storage.objects;
create policy "Owners delete own one pagers" on storage.objects for delete to authenticated using (bucket_id='one-pagers' and (storage.foldername(name))[1]=auth.uid()::text);
