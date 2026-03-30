# Settings Page Design

## Overview
Add a settings/user page at `/app/settings` with a secondary sidebar for settings navigation. Starts with a "General" section containing account info and account deletion.

## Routing
- `/app/settings` → redirects to `/app/settings/general`
- `/app/settings/general` → General settings page

## Page Structure
The settings page reuses the existing `Layout` (main sidebar stays). The content area renders a `SettingsLayout` with:
- **Settings sidebar** (left) — navigation for settings sections, starts with "General"
- **Content area** (right) — `<Outlet />` renders the active settings page

## General Settings Page
Two sections:

### Account Information
- **Email** — read-only, displays current user email
- **Account ID** — read-only, displays user's hashId

### Danger Zone
- **Delete account** — button to permanently delete the account and all data
- Confirmation dialog with typed confirmation (e.g., type "DELETE" to confirm)
- Calls `DELETE /api/auth/account`, destroys session, redirects to landing page

## Backend
- `DELETE /api/auth/account` — deletes the authenticated user and all associated data, destroys session

## Files
- `frontend/src/components/SettingsLayout.tsx` — settings sub-layout with secondary sidebar
- `frontend/src/pages/settings/GeneralSettings.tsx` — general settings page
- `frontend/src/router.tsx` — add settings routes
- `frontend/src/components/Layout.tsx` — add settings nav link
- `frontend/src/services/api.ts` — add deleteAccount API call
- `backend/src/routes/auth.ts` — add DELETE /api/auth/account endpoint
