# Nova Improvement Dashboard

Frontend preview based on the supplied **Improvement Dashboard Workflow** PowerPoint.

## Current stage: frontend first
The website currently uses browser local storage so the complete dashboard layout and interactions can be reviewed before database work begins.

- Dashboard overview: Total Projects, On Track, Delayed, Cost Saving, Project Progress, Progress Trend, Project Timeline, and DMAIC Project Phase.
- Project Improvement: Add, edit, search, filter, and delete project records.
- Project registration fields: Project Code, Project Name, Short Description, DMAIC Phase, Department, Portfolio/Category, Project PIC, Priority, Start Date, Target Completion, Progress, Status, Cost Saving Target (USD), and Cost Saving Actual (USD).
- Highlight, Lowlight, and Need Help: upload one weekly One Pager and register multiple categorized update items against a project, including next steps, needed-from dates, and open/closed status.
- One Pager title must exactly match the project title on the dashboard.
- Responsive layout for desktop and mobile.

## Preview data limitations
- Project and One Pager metadata are stored only in the current browser using localStorage.
- Uploaded One Pager files are stored in this browser using IndexedDB and can be previewed locally (PDF and images display in-page; Office files can be opened/downloaded).
- Preview data is not shared with other users or devices and can be cleared from Settings.
- Settings supports JSON backup/restore for project and update metadata. Attachments are not included in the JSON backup and must be reattached after restoring.
- Action Tracker can export currently open Lowlight and Need Help items to CSV.
- Do not use this preview mode for confidential company data.

## Final backend stage (not applied yet)
After the frontend is approved, the Supabase schema, row-level security, storage bucket, and application integration will be prepared together. SQL is intentionally deferred until the dashboard layout and workflow are finalized.

## Deployment
GitHub Pages uses the workflow in `.github/workflows/pages.yml`. Repository Settings → Pages → Source should be set to **GitHub Actions**.
