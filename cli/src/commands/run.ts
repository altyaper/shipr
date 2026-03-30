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

const POLL_INTERVAL_MS = 3000;
const FETCH_TIMEOUT_MS = 30000;

export async function runCommand(
  scriptPath: string | undefined,
  options: {
    environment: string;
    env?: string[];
    check?: string;
    suite?: string;
    command?: string;
    verbose?: boolean;
  }
): Promise<void> {
  const config = loadConfig();
  if (!config) {
    console.error(
      chalk.red("Not logged in. Run `shipr login` first.")
    );
    process.exit(1);
  }

  // Parse env vars from KEY=VALUE pairs
  const envVars: Record<string, string> = {};
  if (options.env) {
    for (const pair of options.env) {
      const eqIdx = pair.indexOf("=");
      if (eqIdx === -1) {
        console.error(chalk.red(`Invalid env var format: "${pair}". Use KEY=VALUE.`));
        process.exit(1);
      }
      envVars[pair.slice(0, eqIdx)] = pair.slice(eqIdx + 1);
    }
  }

  const ora = (await import("ora")).default;
  const verbose = options.verbose ?? false;

  // Determine mode: suite-based or script-based
  if (options.suite) {
    await runProjectCheck(config, options.suite, options.environment, envVars, options.check, ora, verbose, options.command);
  } else if (scriptPath) {
    await runScriptCheck(config, scriptPath, options.environment, envVars, options.check, ora, verbose);
  } else {
    console.error(chalk.red("Provide a <script> path or use --suite <name>."));
    process.exit(1);
  }
}

async function runScriptCheck(
  config: { apiKey: string; serverUrl: string },
  scriptPath: string,
  environment: string,
  envVars: Record<string, string>,
  checkHashId: string | undefined,
  ora: any,
  verbose: boolean
): Promise<void> {
  if (!fs.existsSync(scriptPath)) {
    console.error(chalk.red(`File not found: ${scriptPath}`));
    process.exit(1);
  }
  const script = fs.readFileSync(scriptPath, "utf-8");

  const body: Record<string, unknown> = { script, environment };
  if (Object.keys(envVars).length > 0) body.envVars = envVars;
  if (checkHashId) body.checkHashId = checkHashId;

  const spinner = ora("Submitting check...").start();
  await submitAndPoll(config, "/api/run-check", body, spinner, verbose);
}

interface ServerCheck {
  hashId: string;
  name: string;
  suite: string | null;
  command: string | null;
  executionMode: string;
}

async function fetchChecks(config: { apiKey: string; serverUrl: string }): Promise<ServerCheck[]> {
  try {
    const res = await fetchWithTimeout(`${config.serverUrl}/api/checks`, {
      headers: { Authorization: `Bearer ${config.apiKey}` },
    });
    if (res.ok) return (await res.json()) as ServerCheck[];
  } catch {
    // Non-fatal
  }
  return [];
}

async function runProjectCheck(
  config: { apiKey: string; serverUrl: string },
  suite: string,
  environment: string,
  envVars: Record<string, string>,
  checkHashId: string | undefined,
  ora: any,
  verbose: boolean,
  command?: string
): Promise<void> {
  const checks = await fetchChecks(config);
  const projectChecks = checks.filter((c) => c.executionMode === "project");

  // Exact name match first (e.g. "lite / projects")
  const exactMatch = projectChecks.find((c) => c.name === suite);
  if (exactMatch) {
    return runSingleCheck(config, exactMatch, environment, envVars, ora, verbose, command);
  }

  // Suite match — find all checks with this suite value
  const suiteMatches = projectChecks.filter((c) => c.suite === suite);

  if (suiteMatches.length === 0) {
    // No matches — run as ad-hoc (no check linkage)
    const body: Record<string, unknown> = { suite, environment };
    if (command) body.command = command;
    if (Object.keys(envVars).length > 0) body.envVars = envVars;
    if (checkHashId) body.checkHashId = checkHashId;

    const spinner = ora(`Submitting project check (suite: ${suite})...`).start();
    return submitAndPoll(config, "/api/run-project", body, spinner, verbose);
  }

  if (suiteMatches.length === 1) {
    return runSingleCheck(config, suiteMatches[0], environment, envVars, ora, verbose, command);
  }

  // Multiple matches — run all specs in the suite
  console.log(chalk.bold(`\nRunning ${suiteMatches.length} checks for suite "${suite}":\n`));
  for (const check of suiteMatches) {
    const specName = check.name.replace(`${suite} / `, "");
    console.log(chalk.dim(`  • ${specName}`));
  }
  console.log();

  let passed = 0;
  let failed = 0;

  for (const check of suiteMatches) {
    const specName = check.name.replace(`${suite} / `, "");
    const spinner = ora(`[${passed + failed + 1}/${suiteMatches.length}] ${specName}...`).start();

    try {
      const body: Record<string, unknown> = {
        suite: check.suite!,
        environment,
        checkHashId: check.hashId,
      };
      if (check.command) body.command = check.command;
      if (Object.keys(envVars).length > 0) body.envVars = envVars;

      const submitRes = await fetchWithTimeout(`${config.serverUrl}/api/run-project`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!submitRes.ok) {
        spinner.fail(chalk.red(`${specName}: failed to submit`));
        failed++;
        continue;
      }

      const { jobId } = (await submitRes.json()) as { jobId: string };
      spinner.text = `[${passed + failed + 1}/${suiteMatches.length}] ${specName} (${jobId})...`;

      // Poll until done
      let consecutiveErrors = 0;
      while (true) {
        await new Promise((r) => setTimeout(r, 3000));
        try {
          const pollRes = await fetchWithTimeout(`${config.serverUrl}/api/job/${jobId}`, {
            headers: { Authorization: `Bearer ${config.apiKey}` },
          });
          if (!pollRes.ok) {
            consecutiveErrors++;
            if (consecutiveErrors >= 5) break;
            continue;
          }
          consecutiveErrors = 0;
          const job = (await pollRes.json()) as { status: string };
          if (job.status === "queued" || job.status === "running") continue;

          if (job.status === "healthy" || job.status === "completed") {
            spinner.succeed(chalk.green(`${specName}: ${job.status}`));
            passed++;
          } else {
            spinner.fail(chalk.red(`${specName}: ${job.status}`));
            failed++;
          }
          break;
        } catch {
          consecutiveErrors++;
          if (consecutiveErrors >= 5) {
            spinner.fail(chalk.red(`${specName}: polling failed`));
            failed++;
            break;
          }
        }
      }
    } catch (err) {
      spinner.fail(chalk.red(`${specName}: ${err instanceof Error ? err.message : err}`));
      failed++;
    }
  }

  // Summary
  console.log(
    `\n${chalk.bold("Summary:")} ${chalk.green(`${passed} passed`)}, ${chalk.red(`${failed} failed`)} / ${suiteMatches.length} total`
  );

  process.exit(failed > 0 ? 1 : 0);
}

async function runSingleCheck(
  config: { apiKey: string; serverUrl: string },
  check: ServerCheck,
  environment: string,
  envVars: Record<string, string>,
  ora: any,
  verbose: boolean,
  commandOverride?: string
): Promise<void> {
  const body: Record<string, unknown> = {
    suite: check.suite!,
    environment,
    checkHashId: check.hashId,
  };
  const cmd = commandOverride || check.command;
  if (cmd) body.command = cmd;
  if (Object.keys(envVars).length > 0) body.envVars = envVars;

  const spinner = ora(`Submitting: ${check.name}...`).start();
  await submitAndPoll(config, "/api/run-project", body, spinner, verbose);
}

async function submitAndPoll(
  config: { apiKey: string; serverUrl: string },
  endpoint: string,
  body: Record<string, unknown>,
  spinner: any,
  verbose: boolean
): Promise<void> {
  try {
    const submitRes = await fetchWithTimeout(`${config.serverUrl}${endpoint}`, {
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

    if (verbose) {
      spinner.succeed(`Job ${jobId} submitted.`);
      console.log(chalk.dim("\n--- Live output ---\n"));
    } else {
      spinner.text = `Job ${jobId} submitted. Polling for results...`;
    }

    // Poll for results, streaming logs in verbose mode
    let job: JobResponse | null = null;
    let lastLogLength = 0;
    let consecutiveErrors = 0;
    const MAX_POLL_ERRORS = 5;

    while (true) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

      try {
        const pollRes = await fetchWithTimeout(`${config.serverUrl}/api/job/${jobId}`, {
          headers: { Authorization: `Bearer ${config.apiKey}` },
        });

        if (!pollRes.ok) {
          consecutiveErrors++;
          if (consecutiveErrors >= MAX_POLL_ERRORS) {
            if (verbose) {
              console.error(chalk.red("\nFailed to poll job status after multiple retries."));
            } else {
              spinner.fail(chalk.red("Failed to poll job status after multiple retries."));
            }
            process.exit(1);
          }
          continue;
        }

        consecutiveErrors = 0;
        job = (await pollRes.json()) as JobResponse;

        // Stream new log output in verbose mode
        if (verbose && job.logs && job.logs.length > lastLogLength) {
          const newOutput = job.logs.slice(lastLogLength);
          process.stdout.write(newOutput);
          lastLogLength = job.logs.length;
        }

        if (job.status !== "queued" && job.status !== "running") {
          break;
        }

        if (!verbose) {
          spinner.text = `Status: ${job.status}...`;
        }
      } catch (pollErr) {
        consecutiveErrors++;
        if (consecutiveErrors >= MAX_POLL_ERRORS) {
          if (verbose) {
            console.error(chalk.red(`\nPolling failed: ${pollErr instanceof Error ? pollErr.message : pollErr}`));
          } else {
            spinner.fail(chalk.red(`Polling failed: ${pollErr instanceof Error ? pollErr.message : pollErr}`));
          }
          process.exit(1);
        }
        // Transient error — retry
        if (verbose) {
          process.stdout.write(chalk.dim(`\n[retry ${consecutiveErrors}/${MAX_POLL_ERRORS}] Poll failed, retrying...\n`));
        }
      }
    }

    if (verbose) {
      console.log(); // newline after streamed output
    }

    // Print results
    if (job!.status === "healthy" || job!.status === "completed") {
      if (verbose) {
        console.log(chalk.green(`\n✔ Check passed — status: ${job!.status}`));
      } else {
        spinner.succeed(chalk.green(`Check passed — status: ${job!.status}`));
      }
    } else {
      if (verbose) {
        console.log(chalk.red(`\n✖ Check finished — status: ${job!.status}`));
      } else {
        spinner.fail(chalk.red(`Check finished — status: ${job!.status}`));
      }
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

    // In non-verbose mode, still show logs at the end
    if (!verbose && job!.logs) {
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

function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal }).finally(() =>
    clearTimeout(timer)
  );
}
