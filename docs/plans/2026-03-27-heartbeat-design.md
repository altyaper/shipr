# Heartbeat Monitoring

## Overview

Heartbeat is a passive monitoring feature for Shipr. Unlike Checks (where Shipr actively runs browser tests), Heartbeat waits for external systems to report in via HTTP pings. If a ping doesn't arrive within the expected period + grace time, Shipr transitions the heartbeat to "down" and alerts.

Use case: monitoring cron jobs, scheduled tasks, data pipelines, backup scripts — anything that runs on a schedule and should report success.

## Architecture Decisions

- **Same app**: Ping endpoint is a regular Express route, monitoring loop is a `setInterval` in the backend. No separate service needed — ping handling is trivially lightweight (update a timestamp, return 200) compared to the Playwright Docker containers the app already runs.
- **Navigation**: Lives under the existing "Detect" sidebar section alongside Checks.
- **Events**: Heartbeat status history is self-contained on its detail page. No entries in the shared Events list.
- **Alert channels**: Reuses existing alert channels (email/webhook) from the Alerts system.

## Heartbeat States

| State | Description |
|-------|-------------|
| `new` | Created, waiting for first ping to activate |
| `up` | Pinging on time, healthy |
| `late` | Past expected period but still within grace window |
| `down` | Past period + grace, alerting |

State transitions:
```
new  ──ping──▶  up
up   ──period expires──▶  late
late ──ping──▶  up
late ──grace expires──▶  down
down ──ping──▶  up
```

## Data Model

### Table: `heartbeats`

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL PK | Internal ID |
| `hash_id` | VARCHAR(64) UNIQUE | External identifier, used in ping URL |
| `name` | VARCHAR(255) | User-given name (e.g. "Nightly DB backup") |
| `status` | VARCHAR(20) | `new`, `up`, `late`, `down` |
| `period_seconds` | INTEGER NOT NULL | Expected interval between pings, stored in seconds |
| `grace_seconds` | INTEGER NOT NULL | Extra wait time before alerting, stored in seconds |
| `last_ping_at` | TIMESTAMP | When the last ping was received (NULL until first ping) |
| `alert_policy` | VARCHAR(20) DEFAULT 'global' | `global` or `custom` |
| `alert_config` | JSONB DEFAULT '{}' | Custom escalation config |
| `alert_channel_ids` | TEXT[] DEFAULT '{}' | Array of channel hashIds to notify |
| `consecutive_failures` | INTEGER DEFAULT 0 | Tracks consecutive down transitions for escalation |
| `created_at` | TIMESTAMP WITH TIME ZONE | Auto-set |
| `updated_at` | TIMESTAMP WITH TIME ZONE | Auto-set |

### Table: `heartbeat_pings`

Stores individual ping events for history chart.

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL PK | — |
| `heartbeat_hash_id` | VARCHAR(64) FK | Links to heartbeat, ON DELETE CASCADE |
| `pinged_at` | TIMESTAMP WITH TIME ZONE | When the ping was received |

Index on `(heartbeat_hash_id, pinged_at)` for efficient range queries.

### Table: `heartbeat_state_changes`

Tracks status transitions for the detail page timeline.

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL PK | — |
| `heartbeat_hash_id` | VARCHAR(64) FK | Links to heartbeat, ON DELETE CASCADE |
| `from_status` | VARCHAR(20) | Previous state |
| `to_status` | VARCHAR(20) | New state |
| `changed_at` | TIMESTAMP WITH TIME ZONE | When the transition happened |

Index on `(heartbeat_hash_id, changed_at)`.

## Ping URL

Format: `{APP_BASE_URL}/ping/{hash_id}`

The endpoint accepts both GET and POST. On receiving a ping:
1. Look up heartbeat by `hash_id`
2. If not found, return 404
3. Update `last_ping_at` to now
4. If status was `new`, `late`, or `down`, transition to `up` (record state change, reset `consecutive_failures`)
5. Insert row into `heartbeat_pings`
6. Return 200 OK

The ping URL is displayed to the user when creating/viewing a heartbeat with copy-to-clipboard.

## Monitoring Loop

A `setInterval` running every 30 seconds in the backend:

```
For each heartbeat WHERE status IN ('up', 'late') AND last_ping_at IS NOT NULL:
  deadline = last_ping_at + period_seconds
  grace_deadline = deadline + grace_seconds
  now = current time

  IF status = 'up' AND now > deadline:
    transition to 'late'

  IF status = 'late' AND now > grace_deadline:
    transition to 'down'
    increment consecutive_failures
    evaluate alert (fire notifications)
```

Heartbeats with status `new` are skipped (waiting for first ping). Heartbeats with status `down` stay down until a ping arrives.

## Alert Configuration

### Global vs Custom

Same pattern as Checks:
- `alert_policy = 'global'`: Uses default escalation settings
- `alert_policy = 'custom'`: Uses `alert_config` JSONB

### Custom Escalation Config

```typescript
interface HeartbeatAlertConfig {
  consecutiveFailures: number;  // Alert when heartbeat fails N times
  failingForMinutes: number;    // Alert when down for more than N minutes
}
```

Default global values:
- `consecutiveFailures: 1` (alert on first failure)
- `failingForMinutes: 0` (alert immediately when down)

### Channel Selection

`alert_channel_ids` stores an array of alert channel hashIds. When alerting:
1. If `alert_channel_ids` is empty, use all enabled channels
2. Otherwise, notify only the specified channels
3. Filter by channel's `notificationEvents.failure` preference

## Backend Implementation

### Migration

File: `backend/scripts/migrations/019_create_heartbeats.sql`

Creates `heartbeats`, `heartbeat_pings`, and `heartbeat_state_changes` tables with indexes and update trigger.

### Model

File: `backend/src/models/Heartbeat.ts`

Sequelize model with `initHeartbeat(sequelize)` export. Fields map to table columns with `underscored: true`.

### Repository

File: `backend/src/services/heartbeatRepository.ts`

Functions:
- `createHeartbeat(data)` — Create with UUID hashId
- `getHeartbeatByHashId(hashId)` — Single lookup
- `getAllHeartbeats()` — List all
- `updateHeartbeat(hashId, data)` — Update settings
- `deleteHeartbeat(hashId)` — Delete with cascade
- `recordPing(hashId)` — Update `last_ping_at`, insert ping row, handle state transition
- `getHeartbeatPings(hashId, start, end)` — Ping history for chart
- `getStateChanges(hashId, start, end)` — State transition log
- `getHeartbeatsDueForCheck()` — Query heartbeats where status is `up` or `late` and `last_ping_at` is not null
- `transitionStatus(hashId, fromStatus, toStatus)` — Update status and insert state change row

### Routes

File: `backend/src/routes/heartbeats.ts`

Endpoints:
- `GET /api/heartbeats` — List all heartbeats
- `POST /api/heartbeats` — Create heartbeat (name, period, grace, alert settings)
- `GET /api/heartbeats/:hashId` — Get heartbeat detail
- `PUT /api/heartbeats/:hashId` — Update heartbeat settings
- `DELETE /api/heartbeats/:hashId` — Delete heartbeat
- `GET /api/heartbeats/:hashId/pings` — Ping history (query params: `start`, `end`)
- `GET /api/heartbeats/:hashId/state-changes` — State change log

Ping endpoint (separate, no `/api` prefix):
- `GET /ping/:hashId` — Receive ping
- `POST /ping/:hashId` — Receive ping

### Monitoring Service

File: `backend/src/services/heartbeatMonitor.ts`

```typescript
export function startHeartbeatMonitor(): void {
  setInterval(async () => {
    const heartbeats = await getHeartbeatsDueForCheck();
    const now = Date.now();

    for (const hb of heartbeats) {
      const lastPing = new Date(hb.lastPingAt).getTime();
      const deadline = lastPing + hb.periodSeconds * 1000;
      const graceDeadline = deadline + hb.graceSeconds * 1000;

      if (hb.status === "up" && now > deadline) {
        await transitionStatus(hb.hashId, "up", "late");
      } else if (hb.status === "late" && now > graceDeadline) {
        await transitionStatus(hb.hashId, "late", "down");
        await evaluateHeartbeatAlert(hb);
      }
    }
  }, 30_000);
}
```

Called from `backend/src/index.ts` on startup.

### Alert Service

File: `backend/src/services/heartbeatAlertService.ts`

`evaluateHeartbeatAlert(heartbeat)` — follows the same pattern as the existing `evaluateAlert` for Checks:
1. Increment `consecutive_failures`
2. Check escalation config (global or custom)
3. Resolve alert channels
4. Dispatch notifications with heartbeat-specific context (name, period, last ping time, downtime duration)

## Frontend Implementation

### API Service

Add to `frontend/src/services/api.ts`:

```typescript
// Types
export interface Heartbeat {
  hashId: string;
  name: string;
  status: "new" | "up" | "late" | "down";
  periodSeconds: number;
  graceSeconds: number;
  lastPingAt: string | null;
  alertPolicy: "global" | "custom";
  alertConfig: { consecutiveFailures?: number; failingForMinutes?: number };
  alertChannelIds: string[];
  consecutiveFailures: number;
  createdAt: string;
  updatedAt: string;
}

export interface HeartbeatPing {
  id: number;
  pingedAt: string;
}

export interface HeartbeatStateChange {
  id: number;
  fromStatus: string;
  toStatus: string;
  changedAt: string;
}

// API functions
listHeartbeats(): Promise<Heartbeat[]>
createHeartbeat(data): Promise<Heartbeat>
getHeartbeat(hashId): Promise<Heartbeat>
updateHeartbeat(hashId, data): Promise<Heartbeat>
deleteHeartbeat(hashId): Promise<void>
getHeartbeatPings(hashId, start, end): Promise<HeartbeatPing[]>
getHeartbeatStateChanges(hashId, start, end): Promise<HeartbeatStateChange[]>
```

### Routes

Add to `frontend/src/router.tsx`:

```typescript
{ path: "heartbeats", element: <HeartbeatsList /> },
{ path: "heartbeats/new", element: <HeartbeatForm /> },
{ path: "heartbeats/:hashId", element: <HeartbeatPage /> },
{ path: "heartbeats/:hashId/edit", element: <HeartbeatForm /> },
```

### Pages

**`HeartbeatsList`** (`frontend/src/pages/HeartbeatsList.tsx`)
- Table of all heartbeats with columns: Name, Status (colored chip), Period, Last Ping, Actions
- Status chip colors: `new` = gray, `up` = green, `late` = amber, `down` = red
- "New Heartbeat" button top-right
- Click row to navigate to detail page

**`HeartbeatForm`** (`frontend/src/pages/HeartbeatForm.tsx`)
- Shared for create and edit (detect via presence of `hashId` param)
- Fields:
  - **Name**: text input
  - **Ping URL**: read-only display with copy button (only shown after creation / in edit mode)
  - **Period**: number input + unit selector (Seconds, Minutes, Hours, Days)
  - **Grace**: number input + unit selector (same options)
  - **Alert settings**: toggle between Global / Custom
    - Custom shows: "When the heartbeat fails N time(s)" + "When failing for more than N minutes"
  - **Channels**: multi-select from existing alert channels (same component pattern as Checks)

**`HeartbeatPage`** (`frontend/src/pages/HeartbeatPage.tsx`)
- Header: heartbeat name, status chip, edit button
- Ping URL display with copy button
- Summary stats: current status, last ping time, period, grace, uptime percentage
- Ping history chart (bar chart similar to CheckRunsChart, showing pings received per time bucket)
- State change log (chronological list of status transitions)

### Navigation

Update `frontend/src/Layout.tsx` sidebar "Detect" section:
- Add "Heartbeats" nav item with a pulse/heartbeat icon below "Checks"

## File Summary

### Backend (new files)
- `backend/scripts/migrations/019_create_heartbeats.sql`
- `backend/src/models/Heartbeat.ts`
- `backend/src/services/heartbeatRepository.ts`
- `backend/src/services/heartbeatMonitor.ts`
- `backend/src/services/heartbeatAlertService.ts`
- `backend/src/routes/heartbeats.ts`

### Backend (modified files)
- `backend/src/index.ts` — Register heartbeat routes, start monitor loop
- `backend/src/models/index.ts` — Initialize Heartbeat model

### Frontend (new files)
- `frontend/src/pages/HeartbeatsList.tsx`
- `frontend/src/pages/HeartbeatForm.tsx`
- `frontend/src/pages/HeartbeatPage.tsx`

### Frontend (modified files)
- `frontend/src/services/api.ts` — Heartbeat API functions and types
- `frontend/src/router.tsx` — Heartbeat routes
- `frontend/src/Layout.tsx` — Sidebar navigation entry
