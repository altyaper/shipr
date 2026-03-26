# Environment Variables & Secrets

## Overview

Add a project-level Environment Variables page (`/env-variables`) with two sections: **Environment Variables** (non-sensitive key-value config) and **Secrets** (sensitive data, encrypted at rest, never revealed in UI). Each section has an inline add form and a table listing existing entries.

---

## 1. Database

### Migration: `016_add_environment_variables.sql`

Single table for both types, differentiated by `is_secret`:

```sql
CREATE TABLE IF NOT EXISTS environment_variables (
  id            SERIAL PRIMARY KEY,
  hash_id       VARCHAR(64) UNIQUE NOT NULL,
  key           VARCHAR(255) NOT NULL UNIQUE,
  value         TEXT NOT NULL,
  is_secret     BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_env_vars_is_secret ON environment_variables(is_secret);

DROP TRIGGER IF EXISTS trg_env_vars_updated_at ON environment_variables;
CREATE TRIGGER trg_env_vars_updated_at
  BEFORE UPDATE ON environment_variables
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

- `key` has a UNIQUE constraint — no duplicate keys across env vars and secrets.
- `value` stores plaintext for env vars, AES-256-GCM encrypted text for secrets.

### Model: `backend/src/models/EnvironmentVariable.ts`

Follow the `AlertChannel` model pattern:

```typescript
export class EnvironmentVariable extends Model {
  declare id: number;
  declare hashId: string;
  declare key: string;
  declare value: string;
  declare isSecret: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}
```

Fields: `id`, `hashId`, `key`, `value`, `isSecret` (boolean), `createdAt`, `updatedAt`.

Register in `backend/src/models/index.ts` alongside existing models.

---

## 2. Encryption

### Utility: `backend/src/utils/crypto.ts`

- AES-256-GCM using Node's built-in `crypto` module.
- Encryption key read from `process.env.ENCRYPTION_KEY` (32-byte hex string).
- Two exported functions: `encrypt(plaintext: string): string` and `decrypt(ciphertext: string): string`.
- The encrypted output format: `iv:authTag:ciphertext` (all hex-encoded, colon-separated).
- Encrypt on create/update of secrets. Decrypt only when injecting into check runs (not in this feature scope).
- The API **never** returns decrypted secret values.

---

## 3. Backend API

### Route file: `backend/src/routes/envVariables.ts`

Register in `backend/src/index.ts` as `app.use("/api", envVariablesRouter)`.

### Repository: `backend/src/services/envVariableRepository.ts`

Follows the `alertChannelRepository` pattern with functions:
- `getAllEnvVariables()` — returns all rows
- `createEnvVariable(key, value, isSecret)` — generates hashId, encrypts value if secret
- `updateEnvVariable(hashId, key, value?)` — if secret and value provided, re-encrypts; if value omitted for secret, keeps existing
- `deleteEnvVariable(hashId)` — deletes by hashId

### Endpoints

| Method | Path | Body | Response |
|--------|------|------|----------|
| `GET` | `/api/env-variables` | — | Array of `{ hashId, key, value, isSecret, createdAt, updatedAt }`. Secret rows have `value: null`. |
| `POST` | `/api/env-variables` | `{ key, value, isSecret }` | Created entry (secret value returned as `null`). Status `201`. |
| `PUT` | `/api/env-variables/:hashId` | `{ key, value? }` | Updated entry (secret value returned as `null`). If `value` is omitted for a secret, existing value is preserved. |
| `DELETE` | `/api/env-variables/:hashId` | — | Status `204`. |

### Validation rules
- `key`: required, non-empty string, max 255 chars. Must match `/^[A-Z_][A-Z0-9_]*$/i` (env-var naming convention).
- `value`: required on create, optional on update for secrets.
- `isSecret`: required boolean on create, immutable after creation.
- Duplicate `key` returns `409 Conflict`.

---

## 4. Frontend

### API service additions: `frontend/src/services/api.ts`

```typescript
export interface EnvVariable {
  hashId: string;
  key: string;
  value: string | null;  // null for secrets
  isSecret: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function listEnvVariables(): Promise<EnvVariable[]>;
export async function createEnvVariable(payload: { key: string; value: string; isSecret: boolean }): Promise<EnvVariable>;
export async function updateEnvVariable(hashId: string, payload: { key: string; value?: string }): Promise<EnvVariable>;
export async function deleteEnvVariable(hashId: string): Promise<void>;
```

### Page: `frontend/src/pages/EnvironmentVariables.tsx`

Follows the Alerts page pattern. Single scrollable page with two stacked `Paper` sections.

#### Environment Variables section (top Paper)
- **Header**: "Environment Variables" title + subtitle "Non-sensitive configuration data available to all checks."
- **Add form**: row with two `TextField` inputs (Key, Value) + "Add" `Button`. Key field validates the naming pattern on blur.
- **Table** (MUI `Table` with `size="small"`):
  - Columns: **Key**, **Value**, **Actions**
  - Actions column: Edit icon button, Delete icon button
  - Edit: clicking edit makes the row inline-editable (key and value become `TextField`s), with Save/Cancel icon buttons replacing Edit/Delete
  - Delete: `confirm()` dialog, then calls delete API
  - Empty state: "No environment variables configured."

#### Secrets section (bottom Paper)
- **Header**: "Secrets" title + subtitle "Encrypted sensitive data. Values are never revealed after creation."
- **Add form**: row with two `TextField` inputs (Key, Value) + "Add" `Button`. The Value field uses `type="password"`.
- **Table**:
  - Columns: **Key**, **Value**, **Actions**
  - Value column always displays `••••••••` (static masked text)
  - Actions column: Edit icon button, Delete icon button
  - Edit: clicking edit makes the key an editable `TextField`; the value field shows an empty `TextField` with `type="password"` and placeholder "Enter new value to override" — submitting with empty value preserves the existing secret
  - Delete: `confirm()` dialog
  - Empty state: "No secrets configured."

#### State management
- `useQuery` with key `["env-variables"]` to fetch all entries
- Filter into two arrays: `envVars = data.filter(e => !e.isSecret)` and `secrets = data.filter(e => e.isSecret)`
- `useMutation` for create, update, delete — each invalidates `["env-variables"]` on success
- `Snackbar` for success/error feedback (same pattern as Alerts page)

### Router: `frontend/src/router.tsx`

Add route: `{ path: "env-variables", element: <EnvironmentVariables /> }`

---

## 5. Files to create/modify

### New files
| File | Purpose |
|------|---------|
| `backend/scripts/migrations/016_add_environment_variables.sql` | Database migration |
| `backend/src/models/EnvironmentVariable.ts` | Sequelize model |
| `backend/src/utils/crypto.ts` | AES-256-GCM encrypt/decrypt |
| `backend/src/services/envVariableRepository.ts` | DB repository layer |
| `backend/src/routes/envVariables.ts` | Express route handlers |
| `frontend/src/pages/EnvironmentVariables.tsx` | React page component |

### Modified files
| File | Change |
|------|--------|
| `backend/src/models/index.ts` | Import and init `EnvironmentVariable` model, add to exports |
| `backend/src/index.ts` | Register `envVariablesRouter` |
| `frontend/src/services/api.ts` | Add `EnvVariable` interface and 4 API functions |
| `frontend/src/router.tsx` | Add `/env-variables` route |
| `frontend/src/components/Layout.tsx` | Already done — sidebar link exists |
