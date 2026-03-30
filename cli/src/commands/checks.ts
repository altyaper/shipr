import chalk from "chalk";
import { loadConfig } from "../config";

function requireLogin(): { apiKey: string; serverUrl: string } {
  const config = loadConfig();
  if (!config) {
    console.error(chalk.red("Not logged in. Run `shipr login` first."));
    process.exit(1);
  }
  return config;
}

async function api(serverUrl: string, apiKey: string, path: string): Promise<any> {
  const res = await fetch(`${serverUrl}/api${path}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(chalk.red(`API error (${res.status}): ${body}`));
    process.exit(1);
  }
  return res.json();
}

// ── shipr checks list ──────────────────────────────────────────────────

export async function checksListCommand(options: {
  status?: string;
  tag?: string;
  search?: string;
}): Promise<void> {
  const { apiKey, serverUrl } = requireLogin();
  const ora = (await import("ora")).default;
  const spinner = ora("Fetching checks...").start();

  try {
    let checks: any[] = await api(serverUrl, apiKey, "/checks");

    // Client-side filters
    if (options.status) {
      const s = options.status.toLowerCase();
      checks = checks.filter((c: any) => c.previousRunStatus?.toLowerCase() === s);
    }
    if (options.tag) {
      const t = options.tag.toLowerCase();
      checks = checks.filter((c: any) =>
        c.tags?.some((tag: string) => tag.toLowerCase() === t)
      );
    }
    if (options.search) {
      const q = options.search.toLowerCase();
      checks = checks.filter((c: any) => c.name?.toLowerCase().includes(q));
    }

    spinner.stop();

    if (checks.length === 0) {
      console.log(chalk.dim("No checks found."));
      return;
    }

    // Table header
    console.log(
      chalk.bold(
        pad("NAME", 30) + pad("STATUS", 12) + pad("MODE", 10) + pad("ENV", 14) + pad("SCHEDULE", 12) + "ID"
      )
    );
    console.log(chalk.dim("─".repeat(100)));

    for (const c of checks) {
      const status = c.previousRunStatus || "—";
      const statusColor =
        status === "healthy" ? chalk.green : status === "degraded" ? chalk.yellow : status === "failed" ? chalk.red : chalk.dim;
      const mode = c.executionMode === "project" ? c.suite || "project" : "script";

      console.log(
        pad(truncate(c.name, 28), 30) +
          statusColor(pad(status, 12)) +
          pad(mode, 10) +
          pad(c.environment || "—", 14) +
          pad(c.scheduleInterval || "—", 12) +
          chalk.dim(c.hashId)
      );
    }

    console.log(chalk.dim(`\n${checks.length} check(s)`));
  } catch (err) {
    spinner.fail(chalk.red(`Error: ${err instanceof Error ? err.message : err}`));
    process.exit(1);
  }
}

// ── shipr checks get ───────────────────────────────────────────────────

export async function checksGetCommand(
  hashId: string,
  options: { runs?: boolean; errors?: boolean; period?: string }
): Promise<void> {
  const { apiKey, serverUrl } = requireLogin();
  const ora = (await import("ora")).default;
  const spinner = ora("Fetching check details...").start();

  try {
    const check = await api(serverUrl, apiKey, `/checks/${hashId}`);
    spinner.stop();

    // Check details
    console.log(chalk.bold.underline(check.name));
    console.log();
    printField("ID", check.hashId);
    printField("Mode", check.executionMode === "project" ? "project" : "script");
    if (check.suite) printField("Suite", check.suite);
    printField("Environment", check.environment);
    printField("Status", colorStatus(check.previousRunStatus));
    printField("Schedule", check.scheduleInterval || "manual");
    if (check.tags?.length) printField("Tags", check.tags.join(", "));
    printField("Created", formatDate(check.createdAt));
    printField("Updated", formatDate(check.updatedAt));

    // Recent runs
    if (options.runs !== false) {
      const period = options.period || "24h";
      console.log(chalk.bold(`\nRecent Runs (${period}):`));
      const runs: any[] = await api(serverUrl, apiKey, `/checks/${hashId}/runs?period=${period}`);

      if (runs.length === 0) {
        console.log(chalk.dim("  No runs in this period."));
      } else {
        console.log(
          chalk.dim("  " + pad("STATUS", 12) + pad("DURATION", 12) + "TIME")
        );
        for (const r of runs.slice(0, 10)) {
          const dur = r.durationMs != null ? `${(r.durationMs / 1000).toFixed(1)}s` : "—";
          console.log(
            "  " +
              colorStatus(pad(r.status, 12)) +
              pad(dur, 12) +
              chalk.dim(formatDate(r.createdAt))
          );
        }
        if (runs.length > 10) {
          console.log(chalk.dim(`  ... and ${runs.length - 10} more`));
        }
      }
    }

    // Error groups
    if (options.errors) {
      console.log(chalk.bold("\nError Groups:"));
      const groups: any[] = await api(serverUrl, apiKey, `/checks/${hashId}/test-error-groups`);

      if (groups.length === 0) {
        console.log(chalk.dim("  No active error groups."));
      } else {
        for (const g of groups) {
          console.log(
            chalk.red(`  [${g.eventCount}x] `) +
              truncate(g.message, 70) +
              chalk.dim(`  (${g.errorCategory || "unknown"}, last: ${formatDate(g.lastSeen)})`)
          );
        }
      }
    }
  } catch (err) {
    spinner.fail(chalk.red(`Error: ${err instanceof Error ? err.message : err}`));
    process.exit(1);
  }
}

// ── shipr checks stats ─────────────────────────────────────────────────

export async function checksStatsCommand(
  hashId: string,
  options: { period?: string }
): Promise<void> {
  const { apiKey, serverUrl } = requireLogin();
  const ora = (await import("ora")).default;
  const spinner = ora("Fetching stats...").start();

  const period = options.period || "24h";
  const periodParam = `period=${period}`;

  try {
    const [runs, loading, errors] = await Promise.all([
      api(serverUrl, apiKey, `/checks/${hashId}/runs?${periodParam}`) as Promise<any[]>,
      api(serverUrl, apiKey, `/checks/${hashId}/loading?${periodParam}`) as Promise<any[]>,
      api(serverUrl, apiKey, `/checks/${hashId}/errors?${periodParam}`) as Promise<any[]>,
    ]);

    spinner.stop();

    // Run stats
    console.log(chalk.bold.underline(`Stats for ${hashId} (${period})\n`));

    const total = runs.length;
    const healthy = runs.filter((r: any) => r.status === "healthy").length;
    const failed = runs.filter((r: any) => r.status === "failed").length;
    const degraded = runs.filter((r: any) => r.status === "degraded").length;

    console.log(chalk.bold("Runs:"));
    console.log(`  Total: ${total}`);
    console.log(`  ${chalk.green(`Healthy: ${healthy}`)}  ${chalk.yellow(`Degraded: ${degraded}`)}  ${chalk.red(`Failed: ${failed}`)}`);
    if (total > 0) {
      const uptime = ((healthy / total) * 100).toFixed(1);
      console.log(`  Uptime: ${Number(uptime) >= 99 ? chalk.green(uptime + "%") : chalk.yellow(uptime + "%")}`);

      const durations = runs.filter((r: any) => r.durationMs != null).map((r: any) => r.durationMs);
      if (durations.length > 0) {
        const avg = durations.reduce((a: number, b: number) => a + b, 0) / durations.length;
        const p50 = percentile(durations, 50);
        const p95 = percentile(durations, 95);
        console.log(`  Avg duration: ${(avg / 1000).toFixed(1)}s  P50: ${(p50 / 1000).toFixed(1)}s  P95: ${(p95 / 1000).toFixed(1)}s`);
      }
    }

    // Loading metrics
    if (loading.length > 0) {
      console.log(chalk.bold("\nWeb Vitals (avg):"));
      const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

      const ttfb = avg(loading.filter((l: any) => l.ttfbMs != null).map((l: any) => l.ttfbMs));
      const fcp = avg(loading.filter((l: any) => l.fcpMs != null).map((l: any) => l.fcpMs));
      const lcp = avg(loading.filter((l: any) => l.lcpMs != null).map((l: any) => l.lcpMs));

      if (ttfb) console.log(`  TTFB: ${ttfb.toFixed(0)}ms`);
      if (fcp) console.log(`  FCP:  ${fcp.toFixed(0)}ms`);
      if (lcp) console.log(`  LCP:  ${lcp.toFixed(0)}ms`);
    }

    // Error summary
    if (errors.length > 0) {
      console.log(chalk.bold("\nErrors (total across runs):"));
      const sum = (key: string) => errors.reduce((s: number, e: any) => s + (e[key] || 0), 0);
      const ce = sum("consoleErrors");
      const ne = sum("networkErrors");
      const se = sum("scriptErrors");
      const de = sum("documentErrors");

      if (ce) console.log(`  Console:  ${ce}`);
      if (ne) console.log(`  Network:  ${ne}`);
      if (se) console.log(`  Script:   ${se}`);
      if (de) console.log(`  Document: ${de}`);
      if (!ce && !ne && !se && !de) console.log(chalk.dim("  None"));
    }
  } catch (err) {
    spinner.fail(chalk.red(`Error: ${err instanceof Error ? err.message : err}`));
    process.exit(1);
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────

function pad(s: string, width: number): string {
  return s.length >= width ? s.slice(0, width) : s + " ".repeat(width - s.length);
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function printField(label: string, value: string): void {
  console.log(`  ${chalk.dim(label + ":")} ${value}`);
}

function colorStatus(s: string): string {
  if (s === "healthy") return chalk.green(s);
  if (s === "degraded") return chalk.yellow(s);
  if (s === "failed") return chalk.red(s);
  return chalk.dim(s || "—");
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}
