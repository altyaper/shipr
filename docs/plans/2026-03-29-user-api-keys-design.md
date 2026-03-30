# User API Keys Design

## Overview
Add user API keys so users can authenticate API requests with Bearer tokens instead of session cookies. Keys are tied to the user who created them.

## Data Model

New `api_keys` table:
- `id` (serial PK)
- `hash_id` (VARCHAR 32, unique) — public identifier
- `user_id` (integer, FK to users) — owner
- `name` (VARCHAR 255) — user-provided label
- `key_hash` (VARCHAR 255) — bcrypt hash of the API key
- `key_prefix` (VARCHAR 8) — first 8 chars for display (e.g., `sk_a3f2...`)
- `created_at`, `updated_at`

Key format: `sk_` + 48 random hex chars. Raw key shown once at creation, only the hash is stored.

## API Endpoints

All under `/api/auth/api-keys`, require session auth:
- `POST /` — create key. Accepts `{ name }`, returns `{ hashId, name, key, keyPrefix, createdAt }`
- `GET /` — list user's keys. Returns `[{ hashId, name, keyPrefix, createdAt }]`
- `DELETE /:hashId` — delete a key (owner only)

## API Key Auth Middleware

- Checks for `Authorization: Bearer <key>` header
- If present, looks up keys by user-independent key_prefix, then bcrypt.compare to verify
- On match, sets `req.user` like session auth
- Falls through to session auth if no Bearer token

## Frontend

- New "API Keys" item in settings sidebar at `/app/settings/api-keys`
- Table: Name, Key prefix, Created date, Delete action
- Create dialog: name input → shows full key with copy button + warning
- Delete dialog: confirmation before deletion

## Files to modify/create
- `backend/scripts/migrations/025_create_api_keys.sql`
- `backend/src/models/ApiKey.ts`
- `backend/src/models/index.ts` (register model)
- `backend/src/routes/apiKeys.ts`
- `backend/src/middleware/auth.ts` (add Bearer token support)
- `frontend/src/pages/settings/ApiKeysPage.tsx`
- `frontend/src/components/SettingsLayout.tsx` (add nav item)
- `frontend/src/router.tsx` (add route)
- `frontend/src/services/api.ts` (add API functions)
