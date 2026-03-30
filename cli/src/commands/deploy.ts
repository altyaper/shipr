import * as readline from "readline";
import chalk from "chalk";
import { loadConfig } from "../config";
import { loadShiprConfig, loadChecks } from "../helpers/configLoader";
import type { ResolvedCheck } from "../types";

interface ServerCheck {
  hashId: string;
  name: string;
  environment: string;
  scheduleInterval: number | null;
  tags: string[];
  previousRunStatus: string | null;
}

type DiffAction = "create" | "update" | "unchanged";

interface DiffEntry {
  action: DiffAction;
  local: ResolvedCheck;
  remote?: ServerCheck;
  changes?: string[];
}

export async function deployCommand(options: {
  preview?: boolean;
  force?: boolean;
  config?: string;
}): Promise<void> {
  const creds = loadConfig();
  if (!creds) {
    console.error(chalk.red("Not logged in. Run `shipr login` first."));
    process.exit(1);
  }

  const ora = (await import("ora")).default;
  let spinner = ora("Loading config...").start();

  try {
    // 1. Load config and checks
    const { config, configDir } = await loadShiprConfig(options.config);
    const localChecks = await loadChecks(config, configDir);
    spinner.succeed(`Loaded ${localChecks.length} check(s) from ${config.checksDir}`);

    // 2. Fetch server checks
    spinner = ora("Fetching server checks...").start();
    const serverChecks = await fetchServerChecks(creds.serverUrl, creds.apiKey);
    spinner.succeed(`Found ${serverChecks.length} check(s) on server`);

    // 3. Compute diff
    const diff = computeDiff(localChecks, serverChecks);
    const creates = diff.filter((d) => d.action === "create");
    const updates = diff.filter((d) => d.action === "update");
    const unchanged = diff.filter((d) => d.action === "unchanged");
    const orphans = serverChecks.filter(
      (s) => !localChecks.some((l) => l.name === s.name)
    );

    // 4. Display diff
    console.log(
      chalk.bold(`\nDeploying to ${creds.serverUrl}...\n`)
    );

    for (const entry of diff) {
      if (entry.action === "create") {
        console.log(
          chalk.green("  + ") +
            pad(entry.local.name, 30) +
            chalk.dim(
              `(new, schedule: ${formatSchedule(entry.local.scheduleInterval)}, env: ${entry.local.environment})`
            )
        );
      } else if (entry.action === "update") {
        console.log(
          chalk.yellow("  ~ ") +
            pad(entry.local.name, 30) +
            chalk.dim(`(updated: ${entry.changes!.join(", ")})`)
        );
      } else {
        console.log(
          chalk.dim("  = ") +
            pad(entry.local.name, 30) +
            chalk.dim("(unchanged)")
        );
      }
    }

    if (orphans.length > 0) {
      console.log();
      console.log(
        chalk.yellow(
          `  ⚠ ${orphans.length} server check(s) not in local config:`
        )
      );
      for (const o of orphans) {
        console.log(chalk.yellow(`    - "${o.name}"`));
      }
    }

    console.log(
      chalk.dim(
        `\nSummary: ${creates.length} new, ${updates.length} updated, ${unchanged.length} unchanged`
      )
    );

    // 5. Preview mode — stop here
    if (options.preview) {
      console.log(chalk.dim("\n--preview mode, no changes made."));
      return;
    }

    // 6. Nothing to do
    if (creates.length === 0 && updates.length === 0) {
      console.log(chalk.green("\nAll checks up to date."));
      return;
    }

    // 7. Confirm
    if (!options.force) {
      const answer = await prompt("\nDeploy? (y/N) ");
      if (answer.toLowerCase() !== "y") {
        console.log(chalk.dim("Cancelled."));
        return;
      }
    }

    // 8. Execute
    spinner = ora("Deploying...").start();
    let created = 0;
    let updated = 0;

    for (const entry of creates) {
      await createCheck(creds.serverUrl, creds.apiKey, entry.local);
      created++;
      spinner.text = `Deploying... (${created + updated}/${creates.length + updates.length})`;
    }

    for (const entry of updates) {
      await updateCheck(
        creds.serverUrl,
        creds.apiKey,
        entry.remote!.hashId,
        entry.local
      );
      updated++;
      spinner.text = `Deploying... (${created + updated}/${creates.length + updates.length})`;
    }

    spinner.succeed(
      chalk.green(
        `Deployed ${created + updated} check(s): ${created} created, ${updated} updated.`
      )
    );
  } catch (err) {
    spinner.fail(
      chalk.red(`Error: ${err instanceof Error ? err.message : err}`)
    );
    process.exit(1);
  }
}

// ── API helpers ─────────────────────────────────────────────────────────

async function fetchServerChecks(
  serverUrl: string,
  apiKey: string
): Promise<ServerCheck[]> {
  const res = await fetch(`${serverUrl}/api/checks`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch checks: ${await res.text()}`);
  }
  return res.json() as Promise<ServerCheck[]>;
}

async function createCheck(
  serverUrl: string,
  apiKey: string,
  check: ResolvedCheck
): Promise<void> {
  const res = await fetch(`${serverUrl}/api/checks`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: check.name,
      script: check.scriptContent,
      environment: check.environment,
      scheduleInterval: check.scheduleInterval,
      tags: check.tags,
      alertPolicy: check.alertPolicy,
      alertChannelIds: check.alertChannelIds,
      degradationThresholds: check.degradationThresholds,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create check "${check.name}": ${body}`);
  }
}

async function updateCheck(
  serverUrl: string,
  apiKey: string,
  hashId: string,
  check: ResolvedCheck
): Promise<void> {
  const res = await fetch(`${serverUrl}/api/checks/${hashId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: check.name,
      script: check.scriptContent,
      environment: check.environment,
      scheduleInterval: check.scheduleInterval,
      tags: check.tags,
      alertPolicy: check.alertPolicy,
      alertChannelIds: check.alertChannelIds,
      degradationThresholds: check.degradationThresholds,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to update check "${check.name}": ${body}`);
  }
}

// ── Diff logic ──────────────────────────────────────────────────────────

function computeDiff(
  local: ResolvedCheck[],
  server: ServerCheck[]
): DiffEntry[] {
  return local.map((l) => {
    const remote = server.find((s) => s.name === l.name);
    if (!remote) {
      return { action: "create" as const, local: l };
    }

    const changes: string[] = [];
    if (l.environment !== remote.environment) {
      changes.push(`env: ${remote.environment} → ${l.environment}`);
    }
    if (l.scheduleInterval !== remote.scheduleInterval) {
      changes.push(
        `schedule: ${formatSchedule(remote.scheduleInterval)} → ${formatSchedule(l.scheduleInterval)}`
      );
    }
    // Tags comparison
    const localTags = [...l.tags].sort();
    const remoteTags = [...(remote.tags || [])].sort();
    if (JSON.stringify(localTags) !== JSON.stringify(remoteTags)) {
      changes.push("tags changed");
    }
    // We always consider the script potentially changed since we can't
    // compare script content from the list endpoint — mark as update
    // if any other field changed. If only script might have changed,
    // we still flag it since we can't know for sure.
    changes.push("script synced");

    if (changes.length === 1 && changes[0] === "script synced") {
      // Only "script synced" — treat as update to ensure script is current
      return { action: "update" as const, local: l, remote, changes: ["script synced"] };
    }

    return { action: "update" as const, local: l, remote, changes };
  });
}

// ── Utilities ───────────────────────────────────────────────────────────

function pad(s: string, width: number): string {
  return s.length >= width ? s.slice(0, width) : s + " ".repeat(width - s.length);
}

function formatSchedule(interval: number | null): string {
  if (interval === null) return "manual";
  return `${interval}min`;
}

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}
