# Retry Tracking for Check Runs

## Overview

Enable Playwright test retries (up to 3 retries per test) and track retry data end-to-end: from execution through storage to frontend display. Adds a Retry Ratio metric to the CheckMetricsSummary bar and retry attempt tabs on the Event Detail page.

## How Retries Work

Playwright's built-in retry mechanism re-runs failed tests within the same Docker container. The JSON report's `test.results` array contains one entry per attempt (1–4 entries). If the first attempt passes, there's only 1 entry.

- `retryCount = test.results.length - 1` (0 = passed first try, 3 = all retries exhausted)
- Each `results[i]` has its own `status`, `duration`, `error`, and `steps`

## Backend Changes

### 1. Playwright Config
`playwright.config.ts` — add `retries: 3`

### 2. Type Updates
`backend/src/types/job.ts` — update `PlaywrightTestReport`:

```ts
// Each test now stores all attempts:
{
  title: string;
  status: "passed" | "failed" | "timedOut" | "skipped"; // final outcome
  retryCount: number; // results.length - 1
  results: Array<{
    status: "passed" | "failed" | "timedOut" | "skipped";
    duration: number;
    error?: { message: string; stack?: string };
    steps: TestStep[];
  }>;
}
```

### 3. CheckRun Model
`backend/src/models/CheckRun.ts` — add `retryCount: number` column (INTEGER, default 0). Existing rows unaffected.

### 4. Runner
`backend/src/services/runner.ts` — update `transformPlaywrightReport()`:
- Preserve all entries in `test.results` array (currently only takes the last one)
- Compute `retryCount` as max retries across all tests in the run
- Pass `retryCount` to `recordCheckRun()`

### 5. Check Repository
`backend/src/services/checkRepository.ts` — accept and store `retryCount` in `recordCheckRun()`

### 6. API Routes
`backend/src/routes/checks.ts` — include `retryCount` in run/event responses

## Frontend Changes

### 7. API Types
`frontend/src/services/api.ts` — add `retryCount` to `CheckRunPoint` type

### 8. Metrics Summary (4th Card)
`frontend/src/components/CheckMetricsSummary.tsx` — add Retry Ratio card:
- **Formula:** `(runs with retryCount > 0) / total runs × 100`
- **Display:** `12.5%`
- **Hover tooltip:** Total runs, runs with retries, total retry count

```
┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
│ Availability   │ │ P50            │ │ P95            │ │ Retry Ratio    │
│ 99.8%          │ │ 1.2s           │ │ 3.4s           │ │ 12.5%          │
└───────────────┘ └───────────────┘ └───────────────┘ └───────────────┘
```

### 9. Event Detail — Retry Attempt Tabs
`frontend/src/pages/EventDetail.tsx` — when `retryCount > 0`, show tabs:

```
[ Attempt 1 (Failed) | Attempt 2 (Failed) | Attempt 3 (Passed) ]
```

Each tab displays that attempt's status, duration, error, and steps.

## Edge Cases
- Existing runs with no `retryCount` → treated as 0 (column default)
- Run with 0 retries → no attempt tabs shown on Event Detail
- All runs have 0 retries → Retry Ratio shows `0%`
