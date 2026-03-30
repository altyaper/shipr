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
import type { PlaywrightTestReport } from "../types/job";
import { stripAnsi } from "../utils/stripAnsi";
import { getAllEnvVariables } from "./envVariableRepository";
import { decrypt } from "../utils/crypto";
import { getProjectTarballPath } from "../routes/projects";
import { transformPlaywrightReport, collectScreenshots } from "./runner";

const DOCKER_IMAGE = "artprod.dev.bloomberg.com/ds/playwright:1.52";

function emitUpdate(ev: import("./jobEvents").JobUpdateEvent) {
  jobEvents.emit("update", ev);
}

/**
 * Executes a Playwright test suite from an uploaded project tarball.
 *
 * 1. Copies the tarball to a temp directory and extracts it.
 * 2. Spawns Docker mounting the extracted project.
 * 3. Runs npm install + npx playwright test inside the container.
 * 4. Parses results the same way as the script runner.
 */
export function executeProjectJobAsync(
  jobId: string,
  suite: string,
  environment: string,
  userId: number,
  checkHashId?: string,
  cliEnvVars?: Record<string, string>,
  command?: string,
): Promise<void> {
  return new Promise(async (resolve, reject) => {
    const initialLogs = `[Shipr] Starting project check: suite="${suite}", env="${environment}"...\n`;
    updateJob(jobId, { status: "running", logs: initialLogs });
    emitUpdate({ jobId, status: "running", logs: initialLogs, checkHashId });

    // Find the uploaded tarball
    const tarballPath = getProjectTarballPath(userId);
    if (!tarballPath || !fs.existsSync(tarballPath)) {
      const errMsg = "No project uploaded. Run `shipr deploy --upload` first.";
      updateJob(jobId, { status: "failed", logs: initialLogs + errMsg, error: errMsg });
      emitUpdate({ jobId, status: "failed", logs: initialLogs + errMsg, error: errMsg, checkHashId });
      reject(new Error(errMsg));
      return;
    }

    // Extract tarball to temp dir
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shipr-project-"));
    try {
      // Copy tarball to tmpDir and extract
      const { execSync } = require("child_process");
      execSync(`tar -xzf "${tarballPath}" -C "${tmpDir}"`, { stdio: "ignore" });
    } catch (err) {
      const errMsg = `Failed to extract project tarball: ${err}`;
      fs.rmSync(tmpDir, { recursive: true, force: true });
      updateJob(jobId, { status: "failed", logs: initialLogs + errMsg, error: errMsg });
      emitUpdate({ jobId, status: "failed", logs: initialLogs + errMsg, error: errMsg, checkHashId });
      reject(new Error(errMsg));
      return;
    }

    const startTime = Date.now();
    const containerWorkDir = "/app/project";

    // Build env flags
    const envFlags: string[] = [];
    try {
      const envVars = await getAllEnvVariables();
      for (const v of envVars) {
        const val = v.isSecret ? decrypt(v.value) : v.value;
        envFlags.push("-e", `${v.key}=${val}`);
      }
    } catch (err) {
      console.error("[project-runner] Failed to fetch environment variables:", err);
    }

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
        `${tmpDir}:${containerWorkDir}`,
        "-w",
        containerWorkDir,
        "-e",
        `PLAYWRIGHT_TEST_TYPE=${suite}`,
        "-e",
        `ENVIRONMENT=${environment}`,
        "-e",
        "CI=true",
        ...envFlags,
        DOCKER_IMAGE,
        "sh",
        "-c",
        `npm install --ignore-scripts 2>&1 && ${command || "npx playwright test --reporter=list,json"}`,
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
      // Parse JSON report — search recursively since projects may output
      // to custom paths (e.g. reports/lite/report.json)
      let report: PlaywrightTestReport | undefined;
      let retryCount = 0;
      try {
        const reportPath = findFile(tmpDir, "report.json");
        if (reportPath) {
          const raw = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
          const transformed = transformPlaywrightReport(raw);
          report = transformed.report;
          retryCount = transformed.retryCount;
        }
      } catch (e) {
        console.error("[project-runner] Failed to parse Playwright JSON report:", e);
      }

      // Collect screenshots from Playwright output directories
      const screenshots = collectScreenshots(tmpDir);
      if (report && screenshots.length > 0) {
        report.screenshots = screenshots;
      }

      fs.rmSync(tmpDir, { recursive: true, force: true });

      const durationMs = Date.now() - startTime;

      if (code !== 0) {
        const errorMsg = `Process exited with code ${code}`;
        output += `\n[Shipr] Project check failed with exit code ${code}.\n`;
        updateJob(jobId, { status: "failed", logs: output, error: errorMsg, report });
        emitUpdate({ jobId, status: "failed", logs: output, error: errorMsg, report, checkHashId });

        if (checkHashId) {
          updateRunStatus(checkHashId, "failed").catch((err) =>
            console.error("[project-runner] Failed to update check run status:", err)
          );
          recordCheckRun(checkHashId, "failed", durationMs, stripAnsi(output), report, undefined, undefined, undefined, [], retryCount)
            .then(() => evaluateAlert(checkHashId))
            .catch((err) => console.error("[project-runner] Failed to record check run:", err));
        }
      } else {
        let status: "healthy" | "degraded" = "healthy";
        let degradationReasons: import("../types/check").DegradationEvent[] = [];

        if (checkHashId) {
          try {
            const check = await getCheckByHashId(checkHashId);
            const result = analyzeCheckRun(
              0,
              durationMs,
              report,
              undefined,
              undefined,
              undefined,
              check?.degradationThresholds ?? null,
            );
            status = result.status as "healthy" | "degraded";
            degradationReasons = result.degradationReasons;
          } catch (err) {
            console.error("[project-runner] Failed to analyze check run:", err);
          }
        }

        if (status === "degraded") {
          output += "\n[Shipr] Project check passed with degraded performance.\n";
        } else {
          output += "\n[Shipr] Project check passed.\n";
        }
        updateJob(jobId, { status, logs: output, report });
        emitUpdate({ jobId, status, logs: output, report, checkHashId });

        if (checkHashId) {
          updateRunStatus(checkHashId, status).catch((err) =>
            console.error("[project-runner] Failed to update check run status:", err)
          );
          recordCheckRun(checkHashId, status, durationMs, stripAnsi(output), report, undefined, undefined, undefined, degradationReasons, retryCount)
            .then(() => evaluateAlert(checkHashId))
            .catch((err) => console.error("[project-runner] Failed to record check run:", err));
        }
      }

      resolve();
    });

    child.on("error", (err) => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      const errorLogs = output + `\n[Shipr] Error: ${err.message}\n`;
      updateJob(jobId, { status: "failed", logs: errorLogs, error: err.message });
      emitUpdate({ jobId, status: "failed", logs: errorLogs, error: err.message, checkHashId });

      if (checkHashId) {
        const errDurationMs = Date.now() - startTime;
        updateRunStatus(checkHashId, "failed").catch((e) =>
          console.error("[project-runner] Failed to update check run status:", e)
        );
        recordCheckRun(checkHashId, "failed", errDurationMs, stripAnsi(errorLogs), undefined, undefined, undefined, undefined, [], 0)
          .then(() => evaluateAlert(checkHashId))
          .catch((e) => console.error("[project-runner] Failed to record check run:", e));
      }

      reject(err);
    });
  });
}

/**
 * Recursively search for a file by name, skipping node_modules.
 * Returns the first match found, or null.
 */
function findFile(dir: string, filename: string): string | null {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name === filename) {
      return full;
    }
    if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== ".git") {
      const found = findFile(full, filename);
      if (found) return found;
    }
  }
  return null;
}
