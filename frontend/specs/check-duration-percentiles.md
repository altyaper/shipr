# Check Duration Percentiles Chart

**Date:** 2026-03-25
**Status:** Draft

## Overview

Add a percentile duration chart (P50, P95, P99) to the individual CheckPage, showing aggregated check duration over the last 3 days. The check duration reflects the full browser session, including all pages visited and any waits.

The chart lives below the existing status bar chart and operates independently with its own fixed 3-day time window.

## Requirements

- Display P50, P95, and P99 duration percentiles as three lines on a Recharts `LineChart`
- Fixed 3-day window, independent of the existing bar chart's period selector
- Adaptive time bucketing based on check run frequency
- Frontend-only computation — no backend changes
- Y axis shows duration in human-readable format (ms, s, or min)
- Tooltip shows exact percentile values and sample count per bucket

## Data Flow

1. Component mounts and fetches raw check runs for the last 3 days using the existing `getCheckRunsRange(hashId, start, end)` API
2. Determines adaptive bucket size based on run count
3. Groups runs into time buckets, computes P50/P95/P99 per bucket
4. Renders a Recharts `LineChart` with three styled `Line` elements

No new backend endpoints or database changes are needed. The existing `GET /api/checks/:hashId/runs?start=&end=` endpoint returns all required data (`durationMs`, `createdAt`).

## Adaptive Bucketing

Bucket size is determined by the number of runs in the 3-day window:

| Condition | Bucket Size | Bucket Count | Rationale |
|-----------|-------------|--------------|-----------|
| >= 144 runs (~2/hr avg) | 1 hour | 72 | High-frequency checks get granular view |
| >= 12 runs (~4/day avg) | 6 hours | 12 | Medium-frequency, smooth enough |
| < 12 runs | 12 hours | 6 | Low-frequency, avoids noisy single-sample buckets |

Buckets with zero runs produce no data point (gap in the line) rather than misleading zeros.

## Percentile Computation

For each time bucket:
1. Collect all `durationMs` values, ignoring nulls
2. Sort ascending
3. Compute percentiles using nearest-rank method:
   - P50: value at index `ceil(0.50 * n) - 1`
   - P95: value at index `ceil(0.95 * n) - 1`
   - P99: value at index `ceil(0.99 * n) - 1`

Buckets with < 2 runs still compute what's available (P50 with 1 value is that value), but the tooltip notes the sample count so users can judge statistical significance.

## Visual Design

### Line Styling

| Percentile | Color | Style | Meaning |
|------------|-------|-------|---------|
| P50 | `#3fb950` (green) | Solid | Typical duration |
| P95 | `#d29922` (amber) | Dashed | Slow runs |
| P99 | `#f85149` (red) | Dotted | Worst-case outliers |

Colors match the existing healthy/degraded/failed palette used throughout the app.

### Y Axis (Duration)

Formatted adaptively based on data range:
- Max value < 1,000ms: show as `XXms`
- Max value < 60,000ms: show as `X.Xs`
- Otherwise: show as `X.Xm`

### X Axis (Time)

Label format adapts to bucket size:
- Hourly buckets: `"Mon 2PM"`, show every 6th tick
- 6-hour buckets: `"Mon 6AM"`, show all ticks
- 12-hour buckets: `"Mon AM"`, show all ticks

### Header

Label: **"Check duration"**
Subtitle: "P50, P95, P99 over the last 3 days"
No period selector — the time window is fixed.

### Tooltip

On hover, shows a vertical crosshair and a card with:
- Time range of the bucket (e.g., "Mar 23, 2PM - 3PM")
- P50: 1.2s
- P95: 3.4s
- P99: 8.1s
- Sample count (e.g., "12 runs")

### Legend

Below the chart, labels all three lines with their colors and dash styles.

### Empty States

- No runs in the 3-day window: muted message "No check runs in the last 3 days"
- Bucket with < 2 runs: tooltip notes the count (e.g., "1 run") so users know the percentile is a single data point

## Component Structure

```
CheckPage
  ├── CheckRunsChart          (existing - status bar chart, shared period selector)
  ├── CheckDurationChart      (new - P50/P95/P99 line chart, fixed 3d window)
  └── Sidebar / run list      (existing)
```

### Props

```typescript
interface CheckDurationChartProps {
  checkHashId: string;
}
```

The component is self-contained — it owns its own data fetching via `useQuery`.

### Internal Functions

- `computeAdaptiveBuckets(runs: CheckRunPoint[])` — determines bucket size from run count, groups runs into time buckets
- `computePercentile(sortedValues: number[], p: number)` — returns the value at the given percentile using nearest-rank method

## Files to Change

| File | Action |
|------|--------|
| `frontend/src/components/CheckDurationChart.tsx` | **New** — full component with data fetching, bucketing, percentile computation, and Recharts LineChart |
| `frontend/src/pages/CheckPage.tsx` | **Edit** — render `<CheckDurationChart checkHashId={check.hashId} />` below the existing `CheckRunsChart` |

## Dependencies

No new dependencies. Uses:
- `recharts` (already installed, v3.8.0)
- `@tanstack/react-query` (already installed)
- `getCheckRunsRange` from `frontend/src/services/api.ts` (already exists)

## Why Not ClickHouse / Backend Aggregation

At current scale, a check running every 1 minute for 3 days produces ~4,320 rows. Even with 100 checks, that's ~430K rows. PostgreSQL handles this trivially and the frontend can compute percentiles from the raw data without noticeable latency.

ClickHouse or backend pre-aggregation would become relevant at:
- Thousands of checks across multiple tenants
- Long retention windows (months/years)
- Complex cross-check analytics
