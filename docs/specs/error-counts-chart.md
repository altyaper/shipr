# Error Counts Chart

**Date:** 2026-03-25
**Status:** Draft

## Overview

Add an error counts bar chart to the individual CheckPage showing Console Errors, Network Errors, Script Errors, and Document Errors over the last 3 days. The chart uses grouped bars (one per error category per time bucket) with Y axis starting at 0 and capping at the max error count across all categories.

This feature requires a new backend endpoint to extract error counts from JSONB columns, and a new frontend chart component.

## Error Categories

| Category | Source Column | Filter Logic |
|----------|--------------|-------------|
| Console Errors | `console_logs` (JSONB) | Entries where `level === "error"` |
| Network Errors | `network_logs` (JSONB) | Entries where `(status === 0 \|\| status >= 400)` AND `resourceType NOT IN ("script", "document")` |
| Script Errors | `network_logs` (JSONB) | Entries where `resourceType === "script"` AND `(status === 0 \|\| status >= 400)` |
| Document Errors | `network_logs` (JSONB) | Entries where `resourceType === "document"` AND `(status === 0 \|\| status >= 400)` |

Network Errors covers all failing resource types (fetch, xhr, image, stylesheet, font, etc.) **excluding** those already counted under Script Errors and Document Errors.

## New API Endpoint

### `GET /api/checks/:hashId/errors?start=&end=`

Returns a flat array of error counts extracted from `console_logs` and `network_logs` JSONB columns per run.

**Response type:**

```typescript
interface ErrorCountsPoint {
  hashId: string;
  createdAt: string;
  consoleErrors: number;
  networkErrors: number;
  scriptErrors: number;
  documentErrors: number;
}
```

**Backend logic:**

1. Query `check_runs` where `check_hash_id = :hashId` and `created_at` between `start` and `end`
2. For each run, compute counts from JSONB using PostgreSQL:
   - `consoleErrors`: count elements in `console_logs` where `elem->>'level' = 'error'`
   - `scriptErrors`: count elements in `network_logs` where `elem->>'resourceType' = 'script'` AND (`(elem->>'status')::int = 0` OR `(elem->>'status')::int >= 400`)
   - `documentErrors`: count elements in `network_logs` where `elem->>'resourceType' = 'document'` AND (`(elem->>'status')::int = 0` OR `(elem->>'status')::int >= 400`)
   - `networkErrors`: count elements in `network_logs` where (`(elem->>'status')::int = 0` OR `(elem->>'status')::int >= 400`) AND `elem->>'resourceType' NOT IN ('script', 'document')`
3. Return sorted by `createdAt` ascending

Runs with null `console_logs` or `network_logs` return 0 for those categories.

### Repository Function

Add `getCheckErrorCounts()` to `backend/src/services/checkRepository.ts`:

```typescript
export interface ErrorCountsRow {
  hashId: string;
  createdAt: Date;
  consoleErrors: number;
  networkErrors: number;
  scriptErrors: number;
  documentErrors: number;
}

export async function getCheckErrorCounts(
  checkHashId: string,
  since: Date,
  until?: Date,
): Promise<ErrorCountsRow[]>
```

Uses raw SQL with PostgreSQL JSONB subquery counting via `SELECT count(*) FROM jsonb_array_elements(...)` for each category.

## Frontend Data Flow

1. `ErrorCountsChart` mounts with `checkHashId` prop
2. Fetches `getErrorCounts(hashId, start, end)` via `useQuery` for a fixed 3-day window
3. Groups points into adaptive time buckets (same logic as other charts)
4. Each bucket **sums** the error counts across all runs in that bucket
5. Renders a Recharts `BarChart` with 4 grouped `Bar` elements

## Adaptive Bucketing

Same rules as CheckDurationChart and LoadingMetricsChart:

| Condition | Bucket Size | Bucket Count | Rationale |
|-----------|-------------|--------------|-----------|
| >= 144 runs (~2/hr avg) | 1 hour | 72 | High-frequency checks get granular view |
| >= 12 runs (~4/day avg) | 6 hours | 12 | Medium-frequency, smooth enough |
| < 12 runs | 12 hours | 6 | Low-frequency, avoids noisy single-sample buckets |

Each bucket sums (not averages) error counts — total errors in that time window is more meaningful than average.

Buckets with zero runs show 0 for all categories (bars absent).

## Visual Design

### Chart Type

Recharts `BarChart` with grouped bars (not stacked). Each bucket has up to 4 bars side by side.

### Bar Colors

| Category | Color | Rationale |
|----------|-------|-----------|
| Console Errors | `#f85149` (red) | Matches existing error/failure palette |
| Network Errors | `#d29922` (amber) | Matches warning/degradation palette |
| Script Errors | `#58a6ff` (blue) | Distinct from error colors |
| Document Errors | `#bc8cff` (purple) | Distinct, consistent with Loading chart |

### Y Axis (Count)

- Min: always 0
- Max: highest error count across all buckets and categories, with padding
- Plain integer labels (no duration formatting)

### X Axis (Time)

Label format adapts to bucket size (same as other charts):
- Hourly buckets: `"Mon 2PM"`, show every 6th tick
- 6-hour buckets: `"Mon 6AM"`, show all ticks
- 12-hour buckets: `"Mon AM"`, show all ticks

### Header

Label: **"Errors"**
Subtitle: "Console, network, script and document errors over the last 3 days"

### Tooltip

On hover, shows a card with:
- Time range of the bucket (e.g., "Mar 23, 2PM – 3PM")
- Console: 3 (in red)
- Network: 1 (in amber)
- Script: 0 (in blue)
- Document: 0 (in purple)
- Sample count (e.g., "12 runs")

### Legend

Below the chart, labels all 4 categories with their colors.

### Empty States

- No runs with console/network data in the 3-day window: muted message "No error data in the last 3 days."

## Component Structure

```
CheckPage
  ├── CheckRunsChart          (existing - status bar chart)
  ├── CheckDurationChart      (existing - P50/P95/P99 duration)
  ├── LoadingMetricsChart     (existing - Web Vitals line chart)
  ├── ErrorCountsChart        (new - error counts bar chart)
  └── Sidebar / run list      (existing)
```

### Props

```typescript
interface ErrorCountsChartProps {
  checkHashId: string;
}
```

Self-contained — owns its own data fetching via `useQuery`.

### Internal Functions

- `computeErrorBuckets(points: ErrorCountsPoint[])` — groups into adaptive time buckets, sums error counts per category per bucket
- `ErrorTooltip` — custom Recharts tooltip showing all 4 counts + sample count

## Files to Change

| File | Action |
|------|--------|
| `backend/src/services/checkRepository.ts` | **Edit** — add `getCheckErrorCounts()` function with JSONB counting queries |
| `backend/src/routes/checks.ts` | **Edit** — add `GET /api/checks/:hashId/errors` endpoint, import `getCheckErrorCounts` |
| `frontend/src/services/api.ts` | **Edit** — add `ErrorCountsPoint` type and `getErrorCounts()` function |
| `frontend/src/components/ErrorCountsChart.tsx` | **New** — full chart component with bucketing, summing, and Recharts BarChart |
| `frontend/src/pages/CheckPage.tsx` | **Edit** — render `<ErrorCountsChart checkHashId={check.hashId} />` below LoadingMetricsChart |

## Dependencies

No new dependencies. Uses:
- `recharts` (already installed, v3.8.0) — `BarChart`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `Legend`
- `@tanstack/react-query` (already installed)
- PostgreSQL `jsonb_array_elements()` for JSONB counting (already available)

## Why Frontend Bucketing with Backend Counting

The backend computes per-run error counts from JSONB (avoiding sending full log arrays over the wire). The frontend handles time bucketing and summing, consistent with the other charts. This keeps the endpoint simple and the payload small — just 4 integers per run.
