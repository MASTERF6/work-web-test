# Nova Improvement Dashboard

Frontend for NOVA Improvement Workspace.

## Current architecture: public link + anonymous ownership

NOVA has no visible login or registration page. Supabase Anonymous Authentication runs in the background and gives each browser a stable anonymous identity.

- Anyone with the link can view shared projects and One Pager updates.
- Visitors can create projects and reports.
- Visitors can edit or delete only records created by their anonymous identity.
- One Pager files remain in a private Supabase Storage bucket and are opened with temporary signed URLs.
- Existing local preview backup/restore remains available. Local preview records can be imported after cloud connection.

Anonymous identity is browser/session based. Clearing browser site data or losing its stored auth session can make ownership of earlier records inaccessible. It is not an account recovery system.

Do not use confidential workplace information until access controls, retention, and office deployment have been reviewed.

## Deployment
GitHub Pages uses the workflow in `.github/workflows/pages.yml`. Repository Settings → Pages → Source should be set to **GitHub Actions**.

## Secure backend rollout (December 2026)

A secure shared-workspace foundation is in supabase/secure-workspace.sql.

1. Run supabase/secure-workspace.sql in Supabase SQL Editor.
2. Create the first NOVA account in Supabase Authentication (email/password).
3. Copy the user's UUID from Authentication > Users.
4. Replace USER_UUID in supabase/bootstrap-first-admin.sql and run it in SQL Editor.
5. Add other registered accounts to workspace_members as member or manager. Never let browser users select their own role.
6. One Pager files use a private bucket and paths formatted as workspace UUID / project UUID / report UUID / filename.

Roles: admin manages membership, records, approvals and deletion; manager manages records, approvals and deletion; member creates/updates records but cannot approve or delete projects/files.

The frontend still uses local preview storage until authenticated cloud-sync is completed. Do not enter real or confidential workplace data yet. Existing localStorage/IndexedDB preview records are not automatically uploaded. Never place a Supabase service_role key in this repository or browser code.

## Supabase setup

1. Enable **Authentication → Sign-in / Providers → Anonymous Sign-Ins**.
2. Run `supabase/secure-workspace.sql` if setting up the database from scratch.
3. Run `supabase/public-anonymous-ownership.sql` to apply public-link ownership policies.
4. Keep only the publishable/anon key in `supabase-config.js`. Never expose a service_role key.

Workspace membership tables remain available for a future managed-workspace mode, but the current public-link app does not require manual user creation or workspace membership.


Additional behavior: any visitor may add their own One Pager update items to an existing shared project. Each visitor can still edit or delete only their own update items. Project creation/edit/deletion remains restricted to the project owner.


Last updated: public-link cloud sync foundation and private One Pager signed-URL refresh.
