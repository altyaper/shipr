# Add Google OAuth Login

## Context
The app currently only supports email/password authentication via Passport.js local strategy. We want to add a "Continue with Google" button to the login page so users can authenticate via Google OAuth 2.0.

## Changes

### 1. Backend: Add `passport-google-oauth20` dependency
- `cd backend && npm install passport-google-oauth20 @types/passport-google-oauth20`

### 2. Backend: Add `googleId` column to User model
- **File**: `backend/src/models/User.ts`
- Add `googleId` field (STRING, nullable, unique) to support OAuth users
- Make `passwordHash` nullable (Google users won't have a password)

### 3. Backend: Add Google strategy to Passport config
- **File**: `backend/src/config/passport.ts`
- Add `passport-google-oauth20` Strategy alongside existing local strategy
- Uses env vars: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- Callback URL: `/api/auth/google/callback`
- On callback: find user by `googleId`, or by email (link accounts), or create new user
- Google users are auto-confirmed (`isEmailConfirmed: true`)

### 4. Backend: Add Google OAuth routes
- **File**: `backend/src/routes/auth.ts`
- `GET /api/auth/google` — initiates Google OAuth flow (scope: profile, email)
- `GET /api/auth/google/callback` — handles callback, logs user in, redirects to `/app`

### 5. Frontend: Add "Continue with Google" button to LoginPage
- **File**: `frontend/src/pages/auth/LoginPage.tsx`
- Add a Google button in the `email` step, below the "Continue" button
- Separated by a visual divider ("or")
- Button links to `/api/auth/google` (full page redirect, not AJAX)
- Uses MUI `Button` with `variant="outlined"` and a Google icon (inline SVG)

### 6. Database migration
- Add `google_id` column to `users` table (nullable, unique)
- Make `password_hash` column nullable

## Files to modify
1. `backend/package.json` — new dependency
2. `backend/src/models/User.ts` — add googleId, make passwordHash nullable
3. `backend/src/config/passport.ts` — add Google strategy
4. `backend/src/routes/auth.ts` — add Google OAuth routes
5. `frontend/src/pages/auth/LoginPage.tsx` — add Google login button

## Verification
- Visit `/auth/login` and confirm the "Continue with Google" button appears
- Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` env vars
- Click the button and verify it redirects to Google's OAuth consent screen
- After consent, verify redirect back to `/app` with an active session
