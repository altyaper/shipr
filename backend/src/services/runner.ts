import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { updateJob } from "./jobStore";
import {
  updateRunStatus,
  recordCheckRun,
  getCheckByHashId,
} from "./checkRepository";
import { evaluateAlert } from "./alertService";
import { analyzeCheckRun } from "./degradationAnalyzer";
import jobEvents from "./jobEvents";
import type { JobUpdateEvent } from "./jobEvents";
import type {
  PlaywrightTestReport,
  ReportScreenshot,
  TestStep,
  TestResult,
  ConsoleEntry,
  NetworkEntry,
  NavigationEntry,
} from "../types/job";
import { stripAnsi } from "../utils/stripAnsi";
import { getAllEnvVariables } from "./envVariableRepository";
import { decrypt } from "../utils/crypto";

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

function normalizeResultStatus(
  status: string,
): "passed" | "failed" | "timedOut" | "skipped" {
  if (["passed", "failed", "timedOut", "skipped"].includes(status)) {
    return status as "passed" | "failed" | "timedOut" | "skipped";
  }
  return status === "interrupted" ? "failed" : "skipped";
}

/**
 * Transforms a raw Playwright JSON report into a normalised {@link PlaywrightTestReport}.
 *
 * Walks the nested suite/spec/test tree, flattens describe-block hierarchies into
 * titled suites, and maps each test result to a consistent status enum.
 * Preserves all retry attempts in the `results` array.
 */
export function transformPlaywrightReport(raw: any): { report: PlaywrightTestReport; retryCount: number } {
  const suites: PlaywrightTestReport["suites"] = [];
  let maxRetryCount = 0;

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
            const rawResults: any[] = test.results ?? [];
            const retryCount = Math.max(0, rawResults.length - 1);
            if (retryCount > maxRetryCount) maxRetryCount = retryCount;

            const results: TestResult[] = rawResults.map((result: any) => ({
              status: normalizeResultStatus(result?.status ?? "skipped"),
              duration: result?.duration ?? 0,
              error: result?.error
                ? {
                    message: result.error.message ?? result.error.snippet ?? "",
                    stack: result.error.stack,
                  }
                : undefined,
              steps: transformSteps(result?.steps ?? []),
            }));

            // Final status is from the last result
            const lastResult = results[results.length - 1];
            const finalStatus = lastResult?.status ?? "skipped";

            return {
              title: test.title ?? spec.title ?? "",
              status: finalStatus,
              retryCount,
              results,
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

  return { report: { suites, screenshots: [] }, retryCount: maxRetryCount };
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
const SCREENSHOT_SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "src",
  "public",
  "assets",
  "dist",
  ".cache",
]);

export function collectScreenshots(dir: string): ReportScreenshot[] {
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
        if (!SCREENSHOT_SKIP_DIRS.has(entry.name)) {
          walk(full);
        }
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
 * Executes a Playwright test script inside a Docker container and returns a
 * promise that resolves when the run finishes.
 *
 * The function:
 * 1. Writes the instrumented script to a temp directory.
 * 2. Spawns a Docker container mounting that directory.
 * 3. Streams stdout/stderr to the job store and WebSocket clients.
 * 4. Parses the JSON report, screenshots, and instrumentation traces.
 * 5. Persists the check-run result when a {@link checkHashId} is provided.
 *
 * @param jobId - Unique identifier for this job (used for status updates).
 * @param script - The raw Playwright test script to execute.
 * @param environment - Target environment name injected as an env var.
 * @param checkHashId - Optional check hash ID for persisting run history.
 */
export function executePlaywrightJobAsync(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
  cliEnvVars?: Record<string, string>,
): Promise<void> {
  return new Promise(async (resolve, reject) => {
    const initialLogs = `[Shipr] Starting check in "${environment}" environment...\n`;
    updateJob(jobId, { status: "running", logs: initialLogs });
    emitUpdate({ jobId, status: "running", logs: initialLogs, checkHashId });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shipr-"));
    const scriptFile = "check.spec.ts";
    const instrumentedScript = INSTRUMENTATION_PREFIX + "\n" + script;
    fs.writeFileSync(
      path.join(tmpDir, scriptFile),
      instrumentedScript,
      "utf-8",
    );

    const startTime = Date.now();

    // Fetch user-defined environment variables and secrets
    const envFlags: string[] = [];
    try {
      const envVars = await getAllEnvVariables();
      for (const v of envVars) {
        const val = v.isSecret ? decrypt(v.value) : v.value;
        envFlags.push("-e", `${v.key}=${val}`);
      }
    } catch (err) {
      console.error("[runner] Failed to fetch environment variables:", err);
    }

    // Inject CLI-provided env vars (these take precedence over stored ones)
    if (cliEnvVars) {
      for (const [key, val] of Object.entries(cliEnvVars)) {
        envFlags.push("-e", `${key}=${val}`);
      }
    }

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
        ...envFlags,
        DOCKER_IMAGE,
        "npx",
        "playwright",
        "test",
        "--config=/app/playwright.config.ts",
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
      emitUpdate({ jobId, status: "running", logs: output, checkHashId });
    });

    child.stderr.on("data", (data: Buffer) => {
      output += data.toString();
      updateJob(jobId, { logs: output });
      emitUpdate({ jobId, status: "running", logs: output, checkHashId });
    });

    child.on("close", async (code) => {
      // Parse JSON report and collect screenshots before cleaning up tmp dir
      let report: PlaywrightTestReport | undefined;
      let retryCount = 0;
      try {
        const reportPath = path.join(tmpDir, "report.json");
        if (fs.existsSync(reportPath)) {
          const raw = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
          const transformed = transformPlaywrightReport(raw);
          report = transformed.report;
          retryCount = transformed.retryCount;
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

      const durationMs = Date.now() - startTime;

      if (code !== 0) {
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
          checkHashId,
        });

        if (checkHashId) {
          updateRunStatus(checkHashId, "failed").catch((err) =>
            console.error("[runner] Failed to update check run status:", err),
          );
          recordCheckRun(
            checkHashId,
            "failed",
            durationMs,
            stripAnsi(output),
            report,
            traces.console,
            traces.network,
            traces.navigations,
            [],
            retryCount,
          )
            .then(() => evaluateAlert(checkHashId))
            .catch((err) =>
              console.error("[runner] Failed to record check run:", err),
            );
        }
      } else {
        // code === 0: analyze for degradation
        let status: "healthy" | "degraded" = "healthy";
        let degradationReasons: import("../types/check").DegradationEvent[] =
          [];

        if (checkHashId) {
          try {
            const check = await getCheckByHashId(checkHashId);
            const result = analyzeCheckRun(
              0,
              durationMs,
              report,
              traces.console,
              traces.network,
              traces.navigations,
              check?.degradationThresholds ?? null,
            );
            status = result.status as "healthy" | "degraded";
            degradationReasons = result.degradationReasons;
          } catch (err) {
            console.error("[runner] Failed to analyze check run:", err);
          }
        }

        if (status === "degraded") {
          output += "\n[Shipr] Check passed with degraded performance.\n";
        } else {
          output += "\n[Shipr] Check passed.\n";
        }
        updateJob(jobId, { status, logs: output, report });
        emitUpdate({ jobId, status, logs: output, report, checkHashId });

        if (checkHashId) {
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
            degradationReasons,
            retryCount,
          )
            .then(() => evaluateAlert(checkHashId))
            .catch((err) =>
              console.error("[runner] Failed to record check run:", err),
            );
        }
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
        checkHashId,
      });

      if (checkHashId) {
        const errDurationMs = Date.now() - startTime;
        updateRunStatus(checkHashId, "failed").catch((e) =>
          console.error("[runner] Failed to update check run status:", e),
        );
        recordCheckRun(
          checkHashId,
          "failed",
          errDurationMs,
          stripAnsi(errorLogs),
          undefined,
          undefined,
          undefined,
          undefined,
          [],
          0,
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
  cliEnvVars?: Record<string, string>,
): void {
  executePlaywrightJobAsync(jobId, script, environment, checkHashId, cliEnvVars).catch(
    (err) => {
      console.error("[runner] Job execution error:", err);
    },
  );
}
