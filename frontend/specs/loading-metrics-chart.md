# Loading Metrics Chart (Web Vitals)

**Date:** 2026-03-25
**Status:** Draft

## Overview

Add a loading metrics chart to the individual CheckPage showing 5 Web Vitals over the last 3 days: TTFB, FCP, LCP, Loaded, and DOMContentLoaded. The chart includes a summary row with the latest values and a smooth line chart trending all 5 metrics over time.

This feature requires both backend changes (new instrumentation + new API endpoint) and a new frontend chart component.

## Metrics

| Metric | Source API | Description |
|--------|-----------|-------------|
| TTFB | Already captured as `requestMs` in `NavigationEntry` | Time To First Byte — server response time |
| FCP | `performance.getEntriesByName('first-contentful-paint')` | First Contentful Paint — first text/image rendered |
| LCP | `PerformanceObserver('largest-contentful-paint')` | Largest Contentful Paint — largest visible element rendered |
| DOMContentLoaded (DCL) | `performance.timing.domContentLoadedEventEnd - navigationStart` | HTML parsed and DOM ready |
| Loaded | `performance.timing.loadEventEnd - navigationStart` | Full page load including subresources |

Only the **first navigation** per check run is used. Web Vitals are most meaningful for the initial page load in the browser session.

## Data Capture (Backend)

### NavigationEntry Changes

Extend `NavigationEntry` in `backend/src/types/job.ts`:

```typescript
export interface NavigationEntry {
  // existing fields
  url: string;
  domainLookupMs: number;
  connectionMs: number;
  secureConnectionMs: number;
  requestMs: number;           // TTFB (already captured)
  responseMs: number;
  // new fields
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}
```

No database migration needed — `navigations` is a JSONB column. New fields are added transparently.

### Instrumentation Changes

In `backend/templates/instrumentation.ts`, after a page navigation completes, capture the additional metrics:

- **FCP:** `page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null)`
- **LCP:** Register a `PerformanceObserver` for `largest-contentful-paint` entries before navigation, read the last entry after load
- **DOMContentLoaded:** `page.evaluate(() => { const t = performance.timing; return t.domContentLoadedEventEnd > 0 ? t.domContentLoadedEventEnd - t.navigationStart : null; })`
- **Loaded:** `page.evaluate(() => { const t = performance.timing; return t.loadEventEnd > 0 ? t.loadEventEnd - t.navigationStart : null; })`

These values are attached to the first `NavigationEntry` in the run's navigations array.

## New API Endpoint

### `GET /api/checks/:hashId/loading?start=&end=`

Returns a flat array of Web Vitals extracted from the first navigation of each check run in the time range.

**Response type:**

```typescript
interface LoadingMetricsPoint {
  hashId: string;
  createdAt: string;
  ttfbMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}
```

**Backend logic:**
1. Query `check_runs` where `check_hash_id = :hashId` and `created_at` between `start` and `end`
2. For each run, extract the first element of the `navigations` JSONB array
3. Map `requestMs` → `ttfbMs`, pass through `fcpMs`, `lcpMs`, `domContentLoadedMs`, `loadedMs`
4. Return sorted by `createdAt` descending

This keeps the payload small — no logs, console, screenshots, or full navigation arrays.

## Frontend Data Flow

1. `LoadingMetricsChart` mounts with `checkHashId` prop
2. Fetches `getLoadingMetrics(hashId, start, end)` via `useQuery` for a fixed 3-day window
3. Extracts the latest point's values for the summary row
4. Groups points into adaptive time buckets (same logic as CheckDurationChart)
5. Computes the **median** (P50) of each metric per bucket
6. Renders summary row + Recharts `LineChart` with 5 `Line` elements

## Adaptive Bucketing

Same rules as CheckDurationChart:

| Condition | Bucket Size | Bucket Count | Rationale |
|-----------|-------------|--------------|-----------|
| >= 144 runs (~2/hr avg) | 1 hour | 72 | High-frequency checks get granular view |
| >= 12 runs (~4/day avg) | 6 hours | 12 | Medium-frequency, smooth enough |
| < 12 runs | 12 hours | 6 | Low-frequency, avoids noisy single-sample buckets |

Buckets with zero runs produce no data point (gap in the line).

## Visual Design

### Summary Row

Five metric cards in a horizontal row above the chart, each showing the label and latest value:

| Metric | Color | Label |
|--------|-------|-------|
| TTFB | `#3fb950` (green) | TTFB |
| FCP | `#58a6ff` (blue) | FCP |
| LCP | `#d29922` (amber) | LCP |
| Loaded | `#bc8cff` (purple) | Loaded |
| DCL | `#f85149` (red) | DCL |

Values formatted adaptively: `XXms` under 1s, `X.Xs` under 60s, `X.Xm` otherwise. Null values display as "—".

### Line Chart

- 5 smooth `Line` elements (`type="monotone"`), one per metric
- Colors match summary row
- `strokeWidth={2}`, `dot={false}`, `connectNulls={false}`
- Distinct dash patterns to differentiate overlapping lines:
  - TTFB: solid
  - FCP: `6 3` dashed
  - LCP: `2 3` dotted
  - Loaded: `8 4` long-dashed
  - DCL: `4 2 1 2` dash-dot

### Y Axis (Duration)

Formatted adaptively based on data range:
- Max value < 1,000ms: show as `XXms`
- Max value < 60,000ms: show as `X.Xs`
- Otherwise: show as `X.Xm`

### X Axis (Time)

Label format adapts to bucket size (same as CheckDurationChart):
- Hourly buckets: `"Mon 2PM"`, show every 6th tick
- 6-hour buckets: `"Mon 6AM"`, show all ticks
- 12-hour buckets: `"Mon AM"`, show all ticks

### Header

Label: **"Loading"**
Subtitle: "Web Vitals over the last 3 days"

### Tooltip

On hover, shows a card with:
- Time range of the bucket (e.g., "Mar 23, 2PM – 3PM")
- TTFB: 224ms (in green)
- FCP: 141ms (in blue)
- LCP: 0µs (in amber)
- Loaded: 471ms (in purple)
- DCL: 469ms (in red)
- Sample count (e.g., "12 runs")

### Legend

Below the chart, labels all 5 lines with their colors and dash styles.

### Empty States

- No runs with navigation data in the 3-day window: muted message "No loading data in the last 3 days."
- Bucket with < 2 runs: tooltip notes the count so users know the median is from limited data

## Component Structure

```
CheckPage
  ├── CheckRunsChart          (existing - status bar chart)
  ├── CheckDurationChart      (existing - P50/P95/P99 duration)
  ├── LoadingMetricsChart     (new - Web Vitals line chart)
  └── Sidebar / run list      (existing)
```

### Props

```typescript
interface LoadingMetricsChartProps {
  checkHashId: string;
}
```

Self-contained — owns its own data fetching via `useQuery`.

### Internal Functions

- `computeLoadingBuckets(points: LoadingMetricsPoint[])` — groups into adaptive time buckets, computes median per metric
- `LoadingSummaryRow` — renders 5 metric cards from the latest data point
- `LoadingTooltip` — custom Recharts tooltip showing all 5 values + sample count

## Files to Change

| File | Action |
|------|--------|
| `backend/src/types/job.ts` | **Edit** — add `fcpMs`, `lcpMs`, `domContentLoadedMs`, `loadedMs` to `NavigationEntry` |
| `backend/templates/instrumentation.ts` | **Edit** — capture FCP, LCP, DCL, Loaded via Performance APIs after page load |
| `backend/src/routes/checkRoutes.ts` | **Edit** — add `GET /api/checks/:hashId/loading` endpoint |
| `frontend/src/services/api.ts` | **Edit** — add `LoadingMetricsPoint` type and `getLoadingMetrics()` function |
| `frontend/src/components/LoadingMetricsChart.tsx` | **New** — full chart component with summary row, bucketing, and Recharts LineChart |
| `frontend/src/pages/CheckPage.tsx` | **Edit** — render `<LoadingMetricsChart checkHashId={check.hashId} />` below CheckDurationChart |

## Dependencies

No new dependencies. Uses:
- `recharts` (already installed, v3.8.0)
- `@tanstack/react-query` (already installed)
- Playwright Performance APIs (already available in instrumentation context)

## Why Frontend Computation

Same rationale as CheckDurationChart: a check running every 1 minute for 3 days produces ~4,320 rows. The new endpoint returns only 5 numeric fields per row — the payload is small and the frontend can compute medians without latency issues.
