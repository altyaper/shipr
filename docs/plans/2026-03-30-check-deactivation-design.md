# Check Deactivation / Activation

## Purpose

Allow users to temporarily disable a check without deleting it. Deactivated checks are skipped by the scheduler but retain all configuration and history. Users can re-activate them at any time.

## Database Change

Migration `028_add_check_is_active.sql`:

```sql
ALTER TABLE checks ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
```

All existing checks default to active. The column is `NOT NULL` so every row always has a definitive state.

## API

### `PATCH /api/checks/:hashId/active`

**Request body:**

```json
{ "isActive": false }
```

**Response:** `{ "ok": true }` on success, 404 if check not found.

### `GET /api/checks`

Response now includes `isActive: boolean` for each check.

## Scheduler Behavior

`getChecksDueForInterval` includes `isActive: true` in its `WHERE` clause. Deactivated checks are never returned, so they are completely skipped during scheduling without any additional runtime checks.

## UI Behavior

- The check row dropdown menu shows **Deactivate** (with a pause icon) when the check is active, and **Activate** (with a play icon) when inactive.
- Inactive check rows are visually dimmed (reduced opacity) so users can quickly distinguish them.
- Toggling the state optimistically invalidates the checks query to refresh the list.

## Rollback

Drop the column:

```sql
ALTER TABLE checks DROP COLUMN is_active;
```
