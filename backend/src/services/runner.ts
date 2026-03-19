import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { updateJob } from "./jobStore";
import { updateRunStatus, recordCheckRun } from "./checkRepository";
import { evaluateAlert } from "./alertService";
import jobEvents from "./jobEvents";
import type { JobUpdateEvent } from "./jobEvents";
import type {
  PlaywrightTestReport,
  ReportScreenshot,
  TestStep,
  ConsoleEntry,
  NetworkEntry,
  NavigationEntry,
} from "../types/job";
import { stripAnsi } from "../utils/stripAnsi";

const DOCKER_IMAGE = "artprod.dev.bloomberg.com/ds/playwright:1.52";
const CONTAINER_WORK_DIR = "/app/tests";
const TRACES_FILE = "shipr-traces.json";

// Instrumentation code loaded from templates/instrumentation.ts
const INSTRUMENTATION_PREFIX = fs.readFileSync(
  path.join(__dirname, "../../templates/instrumentation.ts"),
  "utf-8",
);

interface TracesData {
  console?: ConsoleEntry[];
  network?: NetworkEntry[];
  navigations?: NavigationEntry[];
}

/** Emits a job update event via the shared event emitter so WebSocket clients are notified. */
function emitUpdate(event: JobUpdateEvent): void {
  jobEvents.emit("job:update", event);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Recursively transforms raw Playwright step objects into typed {@link TestStep} entries. */
function transformSteps(raw: any[]): TestStep[] {
  return raw.map((s) => ({
    title: s.title ?? "",
    category: s.category ?? "",
    duration: s.duration ?? 0,
    error: s.error
      ? { message: s.error.message ?? "", stack: s.error.stack }
      : undefined,
    steps: s.steps?.length ? transformSteps(s.steps) : undefined,
  }));
}

/**
 * Transforms a raw Playwright JSON report into a normalised {@link PlaywrightTestReport}.
 *
 * Walks the nested suite/spec/test tree, flattens describe-block hierarchies into
 * titled suites, and maps each test result to a consistent status enum.
 */
function transformPlaywrightReport(raw: any): PlaywrightTestReport {
  const suites: PlaywrightTestReport["suites"] = [];

  function collectFromSuite(suite: any, parentTitle: string): void {
    const title = parentTitle
      ? `${parentTitle} › ${suite.title}`
      : (suite.title ?? "");

    if (suite.specs?.length) {
      suites.push({
        title,
        specs: suite.specs.map((spec: any) => ({
          title: spec.title ?? "",
          tests: (spec.tests ?? []).map((test: any) => {
            // Take the last result (final retry)
            const result = test.results?.[test.results.length - 1];
            const status: string = result?.status ?? "skipped";
            return {
              title: test.title ?? spec.title ?? "",
              status: (["passed", "failed", "timedOut", "skipped"].includes(
                status,
              )
                ? status
                : status === "interrupted"
                  ? "failed"
                  : "skipped") as "passed" | "failed" | "timedOut" | "skipped",
              duration: result?.duration ?? 0,
              error: result?.error
                ? {
                    message: result.error.message ?? result.error.snippet ?? "",
                    stack: result.error.stack,
                  }
                : undefined,
              steps: transformSteps(result?.steps ?? []),
            };
          }),
        })),
      });
    }

    // Recurse into nested suites (describe blocks)
    for (const child of suite.suites ?? []) {
      collectFromSuite(child, title);
    }
  }

  for (const suite of raw.suites ?? []) {
    collectFromSuite(suite, "");
  }

  return { suites, screenshots: [] };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/**
 * Recursively walks a directory and collects image files as base64-encoded
 * {@link ReportScreenshot} entries (PNG, JPG, JPEG, WebP).
 */
function collectScreenshots(dir: string): ReportScreenshot[] {
  const screenshots: ReportScreenshot[] = [];

  function walk(current: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (IMAGE_EXTENSIONS.has(ext)) {
          try {
            const data = fs.readFileSync(full);
            const mime = CONTENT_TYPES[ext] ?? "image/png";
            screenshots.push({
              name: entry.name,
              body: `data:${mime};base64,${data.toString("base64")}`,
            });
          } catch {
            // skip unreadable files
          }
        }
      }
    }
  }

  walk(dir);
  return screenshots;
}

/**
 * Generates a Playwright config file for the run.
 *
 * When a setup script is provided, creates a two-project config:
 * 1. "setup" project runs setup.spec.ts (auth/session setup)
 * 2. "check" project runs check.spec.ts with storageState from auth.json
 *
 * When no setup script is provided, generates a simple single-project config.
 */
const AUTH_STATE_PATH = `${CONTAINER_WORK_DIR}/auth.json`;

function generatePlaywrightConfig(hasSetupScript: boolean): string {
  if (hasSetupScript) {
    return `import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./",
  use: { ignoreHTTPSErrors: true },
  projects: [
    { name: "setup", testMatch: "setup.spec.ts" },
    {
      name: "check",
      testMatch: "check.spec.ts",
      use: { storageState: "${AUTH_STATE_PATH}" },
      dependencies: ["setup"],
    },
  ],
});
`;
  }

  return `import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./",
  use: { ignoreHTTPSErrors: true },
});
`;
}

/**
 * Executes a Playwright test script inside a Docker container and returns a
 * promise that resolves when the run finishes.
 *
 * The function:
 * 1. Writes the instrumented script to a temp directory.
 * 2. Optionally writes a setup script (for auth/session) if provided.
 * 3. Generates a dynamic Playwright config (with projects if setup script exists).
 * 4. Spawns a Docker container mounting that directory.
 * 5. Streams stdout/stderr to the job store and WebSocket clients.
 * 6. Parses the JSON report, screenshots, and instrumentation traces.
 * 7. Persists the check-run result when a {@link checkHashId} is provided.
 *
 * @param jobId - Unique identifier for this job (used for status updates).
 * @param script - The raw Playwright test script to execute.
 * @param environment - Target environment name injected as an env var.
 * @param checkHashId - Optional check hash ID for persisting run history.
 * @param setupScriptContent - Optional setup script content for auth/session setup.
 */
export function executePlaywrightJobAsync(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
  setupScriptContent?: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const initialLogs = `[Shipr] Starting check in "${environment}" environment...\n`;
    updateJob(jobId, { status: "running", logs: initialLogs });
    emitUpdate({ jobId, status: "running", logs: initialLogs });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shipr-"));

    // Write the instrumented check script
    const instrumentedScript = INSTRUMENTATION_PREFIX + "\n" + script;
    fs.writeFileSync(
      path.join(tmpDir, "check.spec.ts"),
      instrumentedScript,
      "utf-8",
    );

    // Write setup script if provided (no instrumentation prefix)
    const hasSetupScript = Boolean(setupScriptContent);
    if (setupScriptContent) {
      fs.writeFileSync(
        path.join(tmpDir, "setup.spec.ts"),
        setupScriptContent,
        "utf-8",
      );
    }

    // Generate dynamic Playwright config
    const playwrightConfig = generatePlaywrightConfig(hasSetupScript);
    fs.writeFileSync(
      path.join(tmpDir, "playwright.config.ts"),
      playwrightConfig,
      "utf-8",
    );

    const startTime = Date.now();

    const child = spawn(
      "docker",
      [
        "run",
        "--rm",
        "-v",
        `${tmpDir}:${CONTAINER_WORK_DIR}`,
        "-w",
        CONTAINER_WORK_DIR,
        "-e",
        `ENVIRONMENT=${environment}`,
        "-e",
        "CI=true",
        `-e`,
        `PLAYWRIGHT_JSON_OUTPUT_NAME=${CONTAINER_WORK_DIR}/report.json`,
        DOCKER_IMAGE,
        "npx",
        "playwright",
        "test",
        `--config=${CONTAINER_WORK_DIR}/playwright.config.ts`,
        "--reporter=list,json",
      ],
      {
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    let output = initialLogs;

    child.stdout.on("data", (data: Buffer) => {
      output += data.toString();
      updateJob(jobId, { logs: output });
      emitUpdate({ jobId, status: "running", logs: output });
    });

    child.stderr.on("data", (data: Buffer) => {
      output += data.toString();
      updateJob(jobId, { logs: output });
      emitUpdate({ jobId, status: "running", logs: output });
    });

    child.on("close", (code) => {
      // Parse JSON report and collect screenshots before cleaning up tmp dir
      let report: PlaywrightTestReport | undefined;
      try {
        const reportPath = path.join(tmpDir, "report.json");
        if (fs.existsSync(reportPath)) {
          const raw = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
          report = transformPlaywrightReport(raw);
        }
      } catch (e) {
        console.error("[runner] Failed to parse Playwright JSON report:", e);
      }

      const screenshots = collectScreenshots(tmpDir);
      if (report && screenshots.length > 0) {
        report.screenshots = screenshots;
      }

      // Read instrumentation traces (console & network)
      let traces: TracesData = {};
      try {
        const tracesPath = path.join(tmpDir, TRACES_FILE);
        if (fs.existsSync(tracesPath)) {
          traces = JSON.parse(fs.readFileSync(tracesPath, "utf-8"));
        }
      } catch (e) {
        console.error("[runner] Failed to parse traces:", e);
      }

      fs.rmSync(tmpDir, { recursive: true, force: true });

      const status = code === 0 ? ("completed" as const) : ("failed" as const);

      if (code === 0) {
        output += "\n[Shipr] Check passed.\n";
        updateJob(jobId, { status: "completed", logs: output, report });
        emitUpdate({ jobId, status: "completed", logs: output, report });
      } else {
        const errorMsg = `Process exited with code ${code}`;
        output += `\n[Shipr] Check failed with exit code ${code}.\n`;
        updateJob(jobId, {
          status: "failed",
          logs: output,
          error: errorMsg,
          report,
        });
        emitUpdate({
          jobId,
          status: "failed",
          logs: output,
          error: errorMsg,
          report,
        });
      }

      if (checkHashId) {
        const durationMs = Date.now() - startTime;
        updateRunStatus(checkHashId, status).catch((err) =>
          console.error("[runner] Failed to update check run status:", err),
        );
        recordCheckRun(
          checkHashId,
          status,
          durationMs,
          stripAnsi(output),
          report,
          traces.console,
          traces.network,
          traces.navigations,
        )
          .then(() => {
            if (status === "failed") {
              return evaluateAlert(checkHashId);
            }
          })
          .catch((err) =>
            console.error("[runner] Failed to record check run:", err),
          );
      }

      resolve();
    });

    child.on("error", (err) => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      const errorLogs = output + `\n[Shipr] Error: ${err.message}\n`;
      updateJob(jobId, {
        status: "failed",
        logs: errorLogs,
        error: err.message,
      });
      emitUpdate({
        jobId,
        status: "failed",
        logs: errorLogs,
        error: err.message,
      });

      if (checkHashId) {
        const durationMs = Date.now() - startTime;
        updateRunStatus(checkHashId, "failed").catch((e) =>
          console.error("[runner] Failed to update check run status:", e),
        );
        recordCheckRun(
          checkHashId,
          "failed",
          durationMs,
          stripAnsi(errorLogs),
        )
          .then(() => evaluateAlert(checkHashId))
          .catch((e) =>
            console.error("[runner] Failed to record check run:", e),
          );
      }

      reject(err);
    });
  });
}

/**
 * Fire-and-forget wrapper around {@link executePlaywrightJobAsync}.
 *
 * Kicks off the Playwright job without awaiting its result; errors are
 * logged to the console.
 */
export function executePlaywrightJob(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
  setupScriptContent?: string,
): void {
  executePlaywrightJobAsync(jobId, script, environment, checkHashId, setupScriptContent).catch(
    (err) => {
      console.error("[runner] Job execution error:", err);
    },
  );
}
