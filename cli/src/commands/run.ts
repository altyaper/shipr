import * as fs from "fs";
import chalk from "chalk";
import { loadConfig } from "../config";

interface JobResponse {
  status: string;
  logs?: string;
  error?: string;
  report?: {
    summary?: string;
    duration?: number;
    tests?: { total?: number; passed?: number; failed?: number };
  };
}

const POLL_INTERVAL_MS = 2000;

export async function runCommand(
  scriptPath: string,
  options: { env: string; check?: string }
): Promise<void> {
  const config = loadConfig();
  if (!config) {
    console.error(
      chalk.red("Not logged in. Run `shipr login` first.")
    );
    process.exit(1);
  }

  // Read the script file
  if (!fs.existsSync(scriptPath)) {
    console.error(chalk.red(`File not found: ${scriptPath}`));
    process.exit(1);
  }
  const script = fs.readFileSync(scriptPath, "utf-8");

  const ora = (await import("ora")).default;
  const spinner = ora("Submitting check...").start();

  try {
    // Submit the check
    const body: Record<string, string> = {
      script,
      environment: options.env,
    };
    if (options.check) {
      body.checkHashId = options.check;
    }

    const submitRes = await fetch(`${config.serverUrl}/api/run-check`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!submitRes.ok) {
      const errBody = await submitRes.text();
      spinner.fail(chalk.red(`Failed to submit check: ${errBody}`));
      process.exit(1);
    }

    const { jobId } = (await submitRes.json()) as { jobId: string };
    spinner.text = `Job ${jobId} submitted. Polling for results...`;

    // Poll for results
    let job: JobResponse | null = null;
    while (true) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

      const pollRes = await fetch(`${config.serverUrl}/api/job/${jobId}`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
      });

      if (!pollRes.ok) {
        spinner.fail(chalk.red("Failed to poll job status."));
        process.exit(1);
      }

      job = (await pollRes.json()) as JobResponse;
      if (job.status !== "queued" && job.status !== "running") {
        break;
      }
      spinner.text = `Status: ${job.status}...`;
    }

    // Print results
    if (job!.status === "healthy" || job!.status === "completed") {
      spinner.succeed(chalk.green(`Check passed — status: ${job!.status}`));
    } else {
      spinner.fail(chalk.red(`Check finished — status: ${job!.status}`));
    }

    if (job!.report) {
      const r = job!.report;
      if (r.duration != null) {
        console.log(chalk.dim(`Duration: ${(r.duration / 1000).toFixed(1)}s`));
      }
      if (r.tests) {
        console.log(
          `Tests: ${chalk.green(`${r.tests.passed ?? 0} passed`)}, ${chalk.red(`${r.tests.failed ?? 0} failed`)} / ${r.tests.total ?? 0} total`
        );
      }
      if (r.summary) {
        console.log(chalk.dim(r.summary));
      }
    }

    if (job!.error) {
      console.error(chalk.red(`\nError: ${job!.error}`));
    }

    if (job!.logs) {
      console.log(chalk.dim("\n--- Logs ---"));
      console.log(job!.logs);
    }

    // Exit code
    const isSuccess = job!.status === "healthy" || job!.status === "completed";
    process.exit(isSuccess ? 0 : 1);
  } catch (err) {
    spinner.fail(
      chalk.red(
        `Error: ${err instanceof Error ? err.message : err}`
      )
    );
    process.exit(1);
  }
}
