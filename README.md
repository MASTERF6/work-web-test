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

## Managed-workspace features (future mode)

The repository also contains `supabase/secure-workspace.sql` and `supabase/bootstrap-first-admin.sql` for a future role-managed deployment. They are not the active access model for the current public-link NOVA app.

The active app uses anonymous identities, not manually created email/password accounts. Role-based approvals are therefore read-only/disabled in public mode. Do not run the bootstrap admin script for the current public-link setup.

Never place a Supabase service_role key in this repository or browser code.

## Supabase setup

1. Enable **Authentication → Sign-in / Providers → Anonymous Sign-Ins**.
2. Run `supabase/secure-workspace.sql` if setting up the database from scratch.
3. Run `supabase/public-anonymous-ownership.sql` to apply public-link ownership policies.
4. Keep only the publishable/anon key in `supabase-config.js`. Never expose a service_role key.

Workspace membership tables remain available for a future managed-workspace mode, but the current public-link app does not require manual user creation or workspace membership.


Additional behavior: any visitor may add their own One Pager update items to an existing shared project. Each visitor can still edit or delete only their own update items. Project creation/edit/deletion remains restricted to the project owner.


Last updated: public-link cloud sync, required database title mapping, private One Pager signed URLs, and anonymous-mode approval limitations.
