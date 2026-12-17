# Work Improvement Dashboard

A responsive public workspace for improvement projects and One Pager updates (Highlight, Lowlight, Need Help).

## Setup
1. Create a Supabase project.
2. In Supabase Authentication settings, enable **Anonymous Sign-ins**.
3. Open SQL Editor and run all of `supabase/schema.sql`.
4. Copy the project URL and the publishable (or legacy anon) key into `supabase-config.js`.
5. In repository Settings → Pages, set the build and deployment source to **GitHub Actions**. The workflow in `.github/workflows/pages.yml` handles deployment.

## Ownership and privacy
- Visitors can read project cards and updates.
- Each browser receives a Supabase anonymous-auth session; there is no visible email/password login.
- Only the anonymous account that created a project can edit/delete it. Supabase RLS enforces this on the server, not just in the interface.
- Clearing browser data or changing browser/device can lose the anonymous session, and therefore access to edit that user's projects. Add a recovery/account flow before using this for important business data.
- One Pager bucket is public-read, so uploaded documents can be opened by anyone with the website or file URL. Do not upload confidential, personal, or restricted company information unless the workspace owner has approved public access.

## Project title rule
The One Pager title is checked in the UI and by the database insert policy against the selected project title. When a project title changes, existing update titles are synchronized.
