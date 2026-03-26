# Check Metrics Summary Bar

## Overview

Add a horizontal row of metric cards above the Check Runs chart on the CheckPage, showing key performance indicators for the selected time period.

## Metrics

### Availability
- **Formula:** `(healthy + degraded runs) / total runs × 100`
- **Display:** `99.8%` (one decimal place; `100%` when perfect)
- **Hover tooltip:** Shows breakdown — total runs, successful runs, failed runs

### P50 (Median Duration)
- **Formula:** 50th percentile of `durationMs` across all runs (excluding nulls)
- **Display:** `450ms` (under 1s) or `1.2s` (1s and above)

### P95 (95th Percentile Duration)
- **Formula:** 95th percentile of `durationMs` across all runs (excluding nulls)
- **Display:** Same formatting as P50

## Visual Design

Three equal-width cards in a horizontal row, using `Paper` with the existing dark theme (`#161b22` background, `divider` border).

```
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  Availability    │  │  P50             │  │  P95             │
│  99.8%           │  │  1.2s            │  │  3.4s            │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

- **Label:** Small, muted text (`text.secondary`)
- **Value:** Larger, bold text (`text.primary`)
- Consistent padding (~16px), subtle border matching existing cards

### Availability Tooltip

```
Availability Stats
───────────────
Total runs:      1,240
Successful:      1,237
Failed:              3
```

Styled with the same dark theme as existing tooltips.

## Implementation

### New Component
`frontend/src/components/CheckMetricsSummary.tsx`
- Receives `runs: CheckRunPoint[]` as prop
- Computes availability, P50, P95 via `useMemo`
- Renders three-card horizontal row
- Handles availability hover tooltip

### CheckPage Change
Add `<CheckMetricsSummary runs={allRuns} />` between the header and `<CheckRunsChart>`.

### Edge Cases
- No runs loaded: show `—` for all values
- All `durationMs` null: show `—` for P50/P95
- 100% availability: show `100%` (no decimal)

## Deferred (Not in Scope)
- **Retry Ratio:** Backend doesn't track retries yet
- **Failure Alerts:** No alert failure tracking exists yet

## No Backend Changes Required
All metrics computed client-side from existing `CheckRunPoint[]` data.
