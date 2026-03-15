import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { updateJob } from "./jobStore";

export function executePlaywrightJob(jobId: string, script: string, environment: string): void {
  // Transition to running
  updateJob(jobId, { status: "running", logs: `[bloombergly] Starting check in "${environment}" environment...\n` });

  // Write the script to a temp file
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bloombergly-"));
  const scriptPath = path.join(tmpDir, "check.spec.ts");
  fs.writeFileSync(scriptPath, script, "utf-8");

  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
  const child = spawn(npxBin, ["playwright", "test", scriptPath, "--reporter=list"], {
    cwd: tmpDir,
    env: {
      ...process.env,
      ENVIRONMENT: environment,
      CI: "true",
    },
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
  });

  child.on("error", (err) => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    updateJob(jobId, {
      status: "failed",
      logs: output + `\n[bloombergly] Error: ${err.message}\n`,
      error: err.message,
    });
  });
}
