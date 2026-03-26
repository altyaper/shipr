import type {
  CheckRunStatus,
  DegradationEvent,
  DegradationThresholds,
} from "../types/check";
import type {
  PlaywrightTestReport,
  ConsoleEntry,
  NetworkEntry,
} from "../types/job";

const DEFAULT_THRESHOLDS: DegradationThresholds = {
  maxDurationMs: 30000,
  maxNetworkErrorRate: 0.1,
  maxConsoleErrors: 5,
  maxStepDurationMs: 10000,
  maxSlowNetworkRequestsRate: 0.2,
};

export function analyzeCheckRun(
  exitCode: number,
  durationMs: number,
  report?: PlaywrightTestReport,
  consoleLogs?: ConsoleEntry[],
  networkLogs?: NetworkEntry[],
  _navigations?: unknown,
  thresholds?: DegradationThresholds | null,
): { status: CheckRunStatus; degradationReasons: DegradationEvent[] } {
  if (exitCode !== 0) {
    return { status: "failed", degradationReasons: [] };
  }

  const t = thresholds ?? DEFAULT_THRESHOLDS;
  const reasons: DegradationEvent[] = [];

  // Check total duration
  if (durationMs > t.maxDurationMs) {
    reasons.push({
      metric: "total_duration",
      actualValue: durationMs,
      threshold: t.maxDurationMs,
      severity: "warning",
      message: `Total duration ${(durationMs / 1000).toFixed(1)}s exceeds threshold of ${(t.maxDurationMs / 1000).toFixed(1)}s`,
    });
  }

  // Check console errors
  if (consoleLogs && consoleLogs.length > 0) {
    const errorCount = consoleLogs.filter((e) => e.level === "error").length;
    if (errorCount > t.maxConsoleErrors) {
      reasons.push({
        metric: "console_errors",
        actualValue: errorCount,
        threshold: t.maxConsoleErrors,
        severity: "warning",
        message: `${errorCount} console errors exceed threshold of ${t.maxConsoleErrors}`,
      });
    }
  }

  // Check network error rate
  if (networkLogs && networkLogs.length > 0) {
    const errorCount = networkLogs.filter(
      (e) => e.status === 0 || e.status >= 400,
    ).length;
    const errorRate = errorCount / networkLogs.length;
    if (errorRate > t.maxNetworkErrorRate) {
      reasons.push({
        metric: "network_error_rate",
        actualValue: Math.round(errorRate * 100) / 100,
        threshold: t.maxNetworkErrorRate,
        severity: "warning",
        message: `Network error rate ${(errorRate * 100).toFixed(1)}% exceeds threshold of ${(t.maxNetworkErrorRate * 100).toFixed(1)}%`,
      });
    }

    // Check slow network requests (>3s)
    const slowCount = networkLogs.filter((e) => e.durationMs > 3000).length;
    const slowRate = slowCount / networkLogs.length;
    if (slowRate > t.maxSlowNetworkRequestsRate) {
      reasons.push({
        metric: "slow_network_requests",
        actualValue: Math.round(slowRate * 100) / 100,
        threshold: t.maxSlowNetworkRequestsRate,
        severity: "warning",
        message: `${(slowRate * 100).toFixed(1)}% of network requests are slow (>3s), exceeds threshold of ${(t.maxSlowNetworkRequestsRate * 100).toFixed(1)}%`,
      });
    }
  }

  // Check individual step durations from report
  if (report) {
    for (const suite of report.suites) {
      for (const spec of suite.specs) {
        for (const test of spec.tests) {
          const lastResult = test.results?.[test.results.length - 1];
          const duration = lastResult?.duration ?? 0;
          if (duration > t.maxStepDurationMs) {
            reasons.push({
              metric: "slow_test_step",
              actualValue: duration,
              threshold: t.maxStepDurationMs,
              severity: "warning",
              message: `Test step "${test.title}" took ${(duration / 1000).toFixed(1)}s, exceeds threshold of ${(t.maxStepDurationMs / 1000).toFixed(1)}s`,
            });
          }
        }
      }
    }
  }

  return {
    status: reasons.length > 0 ? "degraded" : "healthy",
    degradationReasons: reasons,
  };
}

/** Maps legacy status values to the new tri-state system. */
export function normalizeStatus(status: string): CheckRunStatus {
  if (status === "completed") return "healthy";
  if (status === "healthy" || status === "degraded" || status === "failed") {
    return status;
  }
  return status as CheckRunStatus;
}
