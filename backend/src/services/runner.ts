import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { updateJob } from "./jobStore";
import { updateRunStatus } from "./checkRepository";

const DOCKER_IMAGE = "artprod.dev.bloomberg.com/ds/playwright:1.52";
const CONTAINER_WORK_DIR = "/app/tests";

export function executePlaywrightJob(jobId: string, script: string, environment: string, checkHashId?: string): void {
  // Transition to running
  updateJob(jobId, { status: "running", logs: `[bloombergly] Starting check in "${environment}" environment...\n` });

  // Write the script to a temp directory on the host
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bloombergly-"));
  const scriptFile = "check.spec.ts";
  fs.writeFileSync(path.join(tmpDir, scriptFile), script, "utf-8");

  const child = spawn("docker", [
    "run",
    "--rm",
    "-v", `${tmpDir}:${CONTAINER_WORK_DIR}`,
    "-w", "/app",
    "-e", `ENVIRONMENT=${environment}`,
    "-e", "CI=true",
    DOCKER_IMAGE,
    "npx", "playwright", "test", "--config=/app/playwright.config.ts", "--reporter=list",
  ], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  let output = "";

  child.stdout.on("data", (data: Buffer) => {
    output += data.toString();
    updateJob(jobId, { logs: output });
  });

  child.stderr.on("data", (data: Buffer) => {
    output += data.toString();
    updateJob(jobId, { logs: output });
  });

  child.on("close", (code) => {
    // Clean up temp dir
    fs.rmSync(tmpDir, { recursive: true, force: true });

    const status = code === 0 ? "completed" : "failed";

    if (code === 0) {
      output += "\n[bloombergly] Check passed.\n";
      updateJob(jobId, { status: "completed", logs: output });
    } else {
      output += `\n[bloombergly] Check failed with exit code ${code}.\n`;
      updateJob(jobId, {
        status: "failed",
        logs: output,
        error: `Process exited with code ${code}`,
      });
    }

    if (checkHashId) {
      updateRunStatus(checkHashId, status).catch((err) =>
        console.error("[runner] Failed to update check run status:", err),
      );
    }
  });

  child.on("error", (err) => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    updateJob(jobId, {
      status: "failed",
      logs: output + `\n[bloombergly] Error: ${err.message}\n`,
      error: err.message,
    });

    if (checkHashId) {
      updateRunStatus(checkHashId, "failed").catch((e) =>
        console.error("[runner] Failed to update check run status:", e),
      );
    }
  });
}
