-- Run after creating the first user in Supabase Authentication.
-- Replace USER_UUID with that user's UUID from Authentication > Users.
do $$
declare
 v_workspace_id uuid;
 first_user uuid := 'USER_UUID'::uuid;
begin
 select id into v_workspace_id from public.workspaces order by created_at asc limit 1;
 if v_workspace_id is null then raise exception 'Run secure-workspace.sql first.'; end if;
 if not exists(select 1 from auth.users where id=first_user) then
  raise exception 'USER_UUID does not match an Auth user.';
 end if;
 insert into public.workspace_members(workspace_id,user_id,role,display_name)
 values(v_workspace_id,first_user,'admin','Workspace Admin')
 on conflict(workspace_id,user_id) do update set role='admin';
end $$;

-- Add an already-registered user as member/manager from SQL Editor:
-- insert into public.workspace_members(workspace_id,user_id,role,display_name,department)
-- values('WORKSPACE_UUID','USER_UUID','member','Display Name','Department');
