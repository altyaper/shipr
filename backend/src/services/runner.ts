import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { updateJob } from "./jobStore";
import { updateRunStatus, recordCheckRun } from "./checkRepository";
import jobEvents from "./jobEvents";
import type { JobUpdateEvent } from "./jobEvents";
import type {
  PlaywrightTestReport,
  ReportScreenshot,
  TestStep,
} from "../types/job";

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;]*m/g;

function stripAnsi(text: string): string {
  return text.replace(ANSI_RE, "");
}

const DOCKER_IMAGE = "artprod.dev.bloomberg.com/ds/playwright:1.52";
const CONTAINER_WORK_DIR = "/app/tests";

function emitUpdate(event: JobUpdateEvent): void {
  jobEvents.emit("job:update", event);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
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

export function executePlaywrightJobAsync(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const initialLogs = `[Shipr] Starting check in "${environment}" environment...\n`;
    updateJob(jobId, { status: "running", logs: initialLogs });
    emitUpdate({ jobId, status: "running", logs: initialLogs });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "Shipr-"));
    const scriptFile = "check.spec.ts";
    fs.writeFileSync(path.join(tmpDir, scriptFile), script, "utf-8");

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
        recordCheckRun(checkHashId, status, durationMs, stripAnsi(output), report).catch((err) =>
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
        recordCheckRun(checkHashId, "failed", durationMs, stripAnsi(errorLogs)).catch((e) =>
          console.error("[runner] Failed to record check run:", e),
        );
      }

      reject(err);
    });
  });
}

export function executePlaywrightJob(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
): void {
  executePlaywrightJobAsync(jobId, script, environment, checkHashId).catch(
    (err) => {
      console.error("[runner] Job execution error:", err);
    },
  );
}
