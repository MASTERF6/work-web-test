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
4. Do not run `supabase/public-owner-access.sql` for this setup; it is an older alternative policy script and conflicts with the active private-bucket setup.
4. Keep only the publishable/anon key in `supabase-config.js`. Never expose a service_role key.

Workspace membership tables remain available for a future managed-workspace mode, but the current public-link app does not require manual user creation or workspace membership.


Additional behavior: any visitor may add their own One Pager update items to an existing shared project. Each visitor can still edit or delete only their own update items. Project creation/edit/deletion remains restricted to the project owner.


Last updated: public-link cloud sync, required database title mapping, private One Pager signed URLs, and anonymous-mode approval limitations.


## NOVA enhancements

The current frontend enhancement layer adds:

- Global search across projects and One Pager reports.
- Shared Activity Log (requires the migration below).
- Deadline, overdue, delayed-project, and recent-activity notifications.
- Project health indicators, archive/restore, and comparison of up to four projects.
- One Pager action items support Low, Medium, High, and Critical priority, with Action Tracker filtering and high/critical notifications.
- Light/dark theme preference stored in the current browser.
- Export Center for project, update, action, and weekly-report CSV files, plus calendar (.ics) and print/PDF output.
- Existing local JSON backup/restore remains available under Settings.

### Enable shared Activity Log

Run `supabase/nova-enhancements.sql` once in the Supabase SQL Editor. Until this migration is applied, Activity Log events are retained locally in the current browser and cloud Activity Log synchronization remains unavailable. After running the migration, refresh NOVA to enable shared history.

Project archive state is stored with the project record. Theme and notification read state are browser-specific preferences. CSV and calendar exports do not include One Pager attachments; use Settings → Export data backup for the workspace JSON backup. The JSON backup includes projects, One Pager update items, team entries, Activity Log, and notification read state.
