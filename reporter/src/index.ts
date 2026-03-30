import type {
  Reporter,
  FullConfig,
  Suite,
  TestCase,
  TestResult as PwTestResult,
  FullResult,
} from "@playwright/test/reporter";

export interface ShiprReporterOptions {
  /** Shipr API key (Bearer token). */
  apiKey: string;
  /** Shipr API base URL. Defaults to http://localhost:3000. */
  apiUrl?: string;
}

// --- Shipr report types (mirrors backend/src/types/job.ts) ---

interface ShiprTestStep {
  title: string;
  category: string;
  duration: number;
  error?: { message: string; stack?: string };
  steps?: ShiprTestStep[];
}

interface ShiprTestResult {
  status: "passed" | "failed" | "timedOut" | "skipped";
  duration: number;
  error?: { message: string; stack?: string };
  steps: ShiprTestStep[];
}

interface ShiprTest {
  title: string;
  status: "passed" | "failed" | "timedOut" | "skipped";
  retryCount: number;
  results: ShiprTestResult[];
}

interface ShiprReport {
  suites: Array<{
    title: string;
    specs: Array<{
      title: string;
      tests: ShiprTest[];
    }>;
  }>;
  screenshots: Array<{ name: string; body: string }>;
}

interface ConsoleEntry {
  level: string;
  text: string;
  timestamp: string;
}

interface NetworkEntry {
  url: string;
  method: string;
  status: number;
  resourceType: string;
  durationMs: number;
}

interface NavigationEntry {
  url: string;
  domainLookupMs: number;
  connectionMs: number;
  secureConnectionMs: number;
  requestMs: number;
  responseMs: number;
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}

interface IngestEntry {
  checkName: string;
  groupName: string;
  status: string;
  durationMs: number;
  report: ShiprReport;
  consoleLogs?: ConsoleEntry[];
  networkLogs?: NetworkEntry[];
  navigations?: NavigationEntry[];
}

// ---

type ValidStatus = "passed" | "failed" | "timedOut" | "skipped";

function normalizeStatus(status: string): ValidStatus {
  if (status === "passed" || status === "failed" || status === "timedOut" || status === "skipped") {
    return status;
  }
  return status === "interrupted" ? "failed" : "skipped";
}

function transformSteps(steps: PwTestResult["steps"]): ShiprTestStep[] {
  return steps.map((step) => ({
    title: step.title ?? "",
    category: step.category ?? "",
    duration: step.duration ?? 0,
    error: step.error
      ? { message: step.error.message ?? "", stack: step.error.stack }
      : undefined,
    steps: step.steps ? transformSteps(step.steps) : undefined,
  }));
}

/**
 * Collect the describe() block titles for a test case, skipping
 * project names and file paths from the Playwright suite hierarchy.
 *
 * Playwright's suite tree is: root → project → file → describe(s) → test
 * We want only the describe-level titles.
 */
function getDescribeChain(tc: TestCase): string[] {
  const allTitles: string[] = [];
  let suite: Suite | undefined = tc.parent;
  while (suite) {
    if (suite.title) allTitles.unshift(suite.title);
    suite = suite.parent;
  }

  // Filter out project names and file paths.
  // File suites contain path separators or end with known extensions.
  return allTitles.filter((title) =>
    !title.includes("/") &&
    !title.includes("\\") &&
    !title.match(/\.(spec|test)\.(ts|js|mjs|mts)$/)
  );
}

/**
 * Get the group name (first describe block) and check name (test title only)
 * for a test case.
 *
 * Example: describe("BQuant Lite") > describe("Tour") > test("shows modal")
 *   → group: "BQuant Lite"
 *   → check: "shows modal"
 */
function getCheckAndGroupNames(tc: TestCase): { groupName: string; checkName: string } {
  const describes = getDescribeChain(tc);

  if (describes.length === 0) {
    // No describe blocks — use file name as group, test title as check
    const fileName = tc.location?.file?.split("/").pop() ?? "Tests";
    const groupName = fileName.replace(/\.(spec|test)\.(ts|js|mjs|mts)$/, "");
    return { groupName, checkName: tc.title };
  }

  const groupName = describes[0];
  return { groupName, checkName: tc.title };
}

class ShiprReporter implements Reporter {
  private apiKey: string;
  private apiUrl: string;
  private startTime = 0;
  private rootSuite: Suite | undefined;

  constructor(options: ShiprReporterOptions) {
    if (!options.apiKey) {
      throw new Error("@shipr/playwright-reporter: apiKey is required");
    }
    this.apiKey = options.apiKey;
    this.apiUrl = (options.apiUrl ?? "http://localhost:3000").replace(/\/+$/, "");
  }

  onBegin(_config: FullConfig, suite: Suite): void {
    this.startTime = Date.now();
    this.rootSuite = suite;
  }

  async onEnd(_result: FullResult): Promise<void> {
    if (!this.rootSuite) return;

    try {
      const entries = this.buildEntries(this.rootSuite);
      if (entries.length === 0) {
        console.log("[Shipr] No tests to report");
        return;
      }
      await this.sendResults(entries);
      console.log(`[Shipr] Sent ${entries.length} check result(s) successfully`);
    } catch (error) {
      // Reporter errors should never fail the test run
      console.error("[Shipr] Failed to send results:", error);
    }
  }

  printsToStdio(): boolean {
    return false;
  }

  // --- Build one ingest entry per test ---

  private buildEntries(rootSuite: Suite): IngestEntry[] {
    const allTests = rootSuite.allTests();
    const entries: IngestEntry[] = [];

    for (const tc of allTests) {
      const { groupName, checkName } = getCheckAndGroupNames(tc);
      const transformed = this.transformTestCase(tc);

      // Total duration across all retries
      const durationMs = tc.results.reduce((sum, r) => sum + (r.duration ?? 0), 0);

      // Extract traces from fixture attachments (last result's attachment wins)
      const traces = this.extractTraces(tc);

      entries.push({
        checkName,
        groupName,
        status: transformed.status === "failed" || transformed.status === "timedOut" ? "failed" : "healthy",
        durationMs,
        report: {
          suites: [{
            title: groupName,
            specs: [{
              title: checkName,
              tests: [transformed],
            }],
          }],
          screenshots: [],
        },
        ...(traces.consoleLogs && { consoleLogs: traces.consoleLogs }),
        ...(traces.networkLogs && { networkLogs: traces.networkLogs }),
        ...(traces.navigations && { navigations: traces.navigations }),
      });
    }

    return entries;
  }

  private extractTraces(tc: TestCase): {
    consoleLogs?: ConsoleEntry[];
    networkLogs?: NetworkEntry[];
    navigations?: NavigationEntry[];
  } {
    // Look for shipr-traces attachment in test results (check last result first)
    for (let i = tc.results.length - 1; i >= 0; i--) {
      const result = tc.results[i];
      for (const attachment of result.attachments ?? []) {
        if (attachment.name === "shipr-traces" && attachment.body) {
          try {
            const data = JSON.parse(attachment.body.toString("utf-8"));
            return {
              consoleLogs: Array.isArray(data.console) ? data.console : undefined,
              networkLogs: Array.isArray(data.network) ? data.network : undefined,
              navigations: Array.isArray(data.navigations) ? data.navigations : undefined,
            };
          } catch {
            // Ignore parse errors
          }
        }
      }
    }
    return {};
  }

  private transformTestCase(tc: TestCase): ShiprTest {
    const results: ShiprTestResult[] = tc.results.map((r) => ({
      status: normalizeStatus(r.status),
      duration: r.duration ?? 0,
      error: r.error
        ? { message: r.error.message ?? "", stack: r.error.stack }
        : undefined,
      steps: transformSteps(r.steps ?? []),
    }));

    const lastResult = results[results.length - 1];
    const finalStatus = lastResult?.status ?? "skipped";

    return {
      title: tc.title ?? "",
      status: finalStatus,
      retryCount: Math.max(0, results.length - 1),
      results,
    };
  }

  // --- HTTP ---

  private async sendResults(entries: IngestEntry[]): Promise<void> {
    const url = `${this.apiUrl}/api/ingest`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ results: entries }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`HTTP ${response.status}: ${text}`);
    }
  }
}

export default ShiprReporter;
