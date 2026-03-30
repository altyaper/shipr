import * as readline from "readline";
import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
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
  suite: string | null;
  executionMode: string;
  previousRunStatus: string | null;
  groupHashId: string | null;
}

interface ServerCheckGroup {
  hashId: string;
  name: string;
  createdAt: string;
}

type DiffAction = "create" | "update" | "unchanged";

interface DiffEntry {
  action: DiffAction;
  local: ResolvedCheck;
  remote?: ServerCheck;
  changes?: string[];
}

const TARBALL_EXCLUDE = [
  "node_modules",
  ".git",
  ".auth",
  "*.tar.gz",
  ".env",
  "playwright-output",
  "reports",
  "dist",
  ".shipr",
];

export async function deployCommand(options: {
  preview?: boolean;
  force?: boolean;
  config?: string;
  upload?: boolean;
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
      const mode = entry.local.executionMode === "project"
        ? `suite: ${entry.local.suite}`
        : `schedule: ${formatSchedule(entry.local.scheduleInterval)}`;

      if (entry.action === "create") {
        console.log(
          chalk.green("  + ") +
            pad(entry.local.name, 30) +
            chalk.dim(`(new, ${mode}, env: ${entry.local.environment})`)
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

    // 4b. Display group diff
    const suitesFromChecks = new Set<string>();
    for (const entry of diff) {
      if (entry.local.suite) suitesFromChecks.add(entry.local.suite);
    }

    if (suitesFromChecks.size > 0) {
      const existingGroups = await fetchCheckGroups(creds.serverUrl, creds.apiKey);
      const existingGroupNames = new Set(existingGroups.map((g) => g.name));

      const groupsToCreate = [...suitesFromChecks].filter((s) => !existingGroupNames.has(s));
      const groupsUnchanged = [...suitesFromChecks].filter((s) => existingGroupNames.has(s));

      console.log(chalk.bold("\nGroups:\n"));

      for (const name of groupsToCreate) {
        const checksInGroup = diff.filter((d) => d.local.suite === name).length;
        console.log(
          chalk.green("  + ") +
            pad(name, 30) +
            chalk.dim(`(new, ${checksInGroup} check(s))`)
        );
      }

      for (const name of groupsUnchanged) {
        const checksInGroup = diff.filter((d) => d.local.suite === name).length;
        console.log(
          chalk.dim("  = ") +
            pad(name, 30) +
            chalk.dim(`(exists, ${checksInGroup} check(s))`)
        );
      }

      console.log(
        chalk.dim(
          `\nGroups summary: ${groupsToCreate.length} new, ${groupsUnchanged.length} existing`
        )
      );
    }

    // 5. Preview mode — stop here
    if (options.preview) {
      if (options.upload) {
        const tarballSize = estimateTarballSize(configDir);
        console.log(chalk.dim(`\nProject upload: ~${tarballSize} (estimated)`));
      }
      console.log(chalk.dim("\n--preview mode, no changes made."));
      return;
    }

    // 6. Nothing to do (unless upload is requested)
    if (creates.length === 0 && updates.length === 0 && !options.upload) {
      console.log(chalk.green("\nAll checks up to date."));
      return;
    }

    // 7. Confirm
    if (!options.force) {
      const uploadNote = options.upload ? " + upload project" : "";
      const answer = await prompt(`\nDeploy${uploadNote}? (y/N) `);
      if (answer.toLowerCase() !== "y") {
        console.log(chalk.dim("Cancelled."));
        return;
      }
    }

    // 8. Execute check deploys
    if (creates.length > 0 || updates.length > 0) {
      spinner = ora("Deploying checks...").start();
      let created = 0;
      let updated = 0;

      for (const entry of creates) {
        await createCheck(creds.serverUrl, creds.apiKey, entry.local);
        created++;
        spinner.text = `Deploying checks... (${created + updated}/${creates.length + updates.length})`;
      }

      for (const entry of updates) {
        await updateCheck(
          creds.serverUrl,
          creds.apiKey,
          entry.remote!.hashId,
          entry.local
        );
        updated++;
        spinner.text = `Deploying checks... (${created + updated}/${creates.length + updates.length})`;
      }

      spinner.succeed(
        chalk.green(
          `Deployed ${created + updated} check(s): ${created} created, ${updated} updated.`
        )
      );
    }

    // 9. Assign checks to groups by suite name
    const suitesToGroup = new Set<string>();
    for (const entry of diff) {
      if (entry.local.suite) suitesToGroup.add(entry.local.suite);
    }

    if (suitesToGroup.size > 0) {
      spinner = ora("Organizing checks into groups by suite...").start();

      // Fetch current groups and fresh server checks (with hashIds for newly created checks)
      const [existingGroups, freshServerChecks] = await Promise.all([
        fetchCheckGroups(creds.serverUrl, creds.apiKey),
        fetchServerChecks(creds.serverUrl, creds.apiKey),
      ]);

      const groupByName = new Map<string, ServerCheckGroup>();
      for (const g of existingGroups) groupByName.set(g.name, g);

      // Create missing groups
      for (const suite of suitesToGroup) {
        if (!groupByName.has(suite)) {
          const newGroup = await createCheckGroup(creds.serverUrl, creds.apiKey, suite);
          groupByName.set(suite, newGroup);
        }
      }

      // Move checks into their suite's group if not already assigned
      let moved = 0;
      for (const entry of diff) {
        if (!entry.local.suite) continue;
        const group = groupByName.get(entry.local.suite);
        if (!group) continue;

        const serverCheck = freshServerChecks.find((s) => s.name === entry.local.name);
        if (!serverCheck) continue;

        // Skip if already in the correct group
        if (serverCheck.groupHashId === group.hashId) continue;

        await moveCheckToGroup(creds.serverUrl, creds.apiKey, serverCheck.hashId, group.hashId);
        moved++;
      }

      if (moved > 0) {
        spinner.succeed(chalk.green(`Organized ${moved} check(s) into ${suitesToGroup.size} group(s)`));
      } else {
        spinner.succeed(chalk.dim("All checks already in correct groups"));
      }
    }

    // 10. Upload project tarball
    if (options.upload) {
      spinner = ora("Creating project tarball...").start();

      const tarballPath = createTarball(configDir);
      const stats = fs.statSync(tarballPath);
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(1);
      spinner.text = `Uploading project (${sizeMB} MB)...`;

      await uploadProject(creds.serverUrl, creds.apiKey, tarballPath);
      fs.unlinkSync(tarballPath); // Clean up temp tarball

      spinner.succeed(chalk.green(`Project uploaded (${sizeMB} MB)`));
    }
  } catch (err) {
    spinner.fail(
      chalk.red(`Error: ${err instanceof Error ? err.message : err}`)
    );
    process.exit(1);
  }
}

// ── Tarball helpers ─────────────────────────────────────────────────────

function createTarball(projectDir: string): string {
  const tarballPath = path.join(projectDir, ".shipr-upload.tar.gz");

  const excludeFlags = TARBALL_EXCLUDE.map((e) => `--exclude='${e}'`).join(" ");

  // Also respect .gitignore if git is available
  let files: string;
  try {
    // Use git ls-files to get tracked files (respects .gitignore)
    files = execSync("git ls-files --cached --others --exclude-standard", {
      cwd: projectDir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    // Filter out excluded patterns
    const filteredFiles = files
      .split("\n")
      .filter((f) => {
        return !TARBALL_EXCLUDE.some((exc) => {
          if (exc.startsWith("*")) return f.endsWith(exc.slice(1));
          return f.startsWith(exc + "/") || f === exc;
        });
      })
      .join("\n");

    // Create tarball from the filtered file list
    execSync(`echo "${filteredFiles}" | tar -czf "${tarballPath}" -T -`, {
      cwd: projectDir,
      stdio: ["ignore", "ignore", "ignore"],
    });
  } catch {
    // Fallback: use tar directly with excludes
    execSync(`tar -czf "${tarballPath}" ${excludeFlags} .`, {
      cwd: projectDir,
      stdio: ["ignore", "ignore", "ignore"],
    });
  }

  return tarballPath;
}

function estimateTarballSize(projectDir: string): string {
  try {
    const output = execSync(
      "git ls-files --cached --others --exclude-standard | xargs du -sh 2>/dev/null | tail -1",
      { cwd: projectDir, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    return output.split("\t")[0] || "unknown";
  } catch {
    return "unknown";
  }
}

async function uploadProject(
  serverUrl: string,
  apiKey: string,
  tarballPath: string
): Promise<void> {
  const fileBuffer = fs.readFileSync(tarballPath);
  const blob = new Blob([fileBuffer], { type: "application/gzip" });

  const formData = new FormData();
  formData.append("project", blob, "project.tar.gz");

  const res = await fetch(`${serverUrl}/api/project/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to upload project: ${body}`);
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
  const body: Record<string, unknown> = {
    name: check.name,
    environment: check.environment,
    scheduleInterval: check.scheduleInterval,
    tags: check.tags,
    alertPolicy: check.alertPolicy,
    alertChannelIds: check.alertChannelIds,
    degradationThresholds: check.degradationThresholds,
    executionMode: check.executionMode,
  };

  if (check.executionMode === "project") {
    body.suite = check.suite;
    if (check.command) body.command = check.command;
    body.script = "";
  } else {
    body.script = check.scriptContent;
  }

  const res = await fetch(`${serverUrl}/api/checks`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Failed to create check "${check.name}": ${errBody}`);
  }
}

async function updateCheck(
  serverUrl: string,
  apiKey: string,
  hashId: string,
  check: ResolvedCheck
): Promise<void> {
  const body: Record<string, unknown> = {
    name: check.name,
    environment: check.environment,
    scheduleInterval: check.scheduleInterval,
    tags: check.tags,
    alertPolicy: check.alertPolicy,
    alertChannelIds: check.alertChannelIds,
    degradationThresholds: check.degradationThresholds,
    executionMode: check.executionMode,
  };

  if (check.executionMode === "project") {
    body.suite = check.suite;
    if (check.command) body.command = check.command;
    body.script = "";
  } else {
    body.script = check.scriptContent;
  }

  const res = await fetch(`${serverUrl}/api/checks/${hashId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Failed to update check "${check.name}": ${errBody}`);
  }
}

async function fetchCheckGroups(
  serverUrl: string,
  apiKey: string
): Promise<ServerCheckGroup[]> {
  const res = await fetch(`${serverUrl}/api/check-groups`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) return [];
  return res.json() as Promise<ServerCheckGroup[]>;
}

async function createCheckGroup(
  serverUrl: string,
  apiKey: string,
  name: string
): Promise<ServerCheckGroup> {
  const res = await fetch(`${serverUrl}/api/check-groups`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error(`Failed to create group "${name}": ${await res.text()}`);
  }
  return res.json() as Promise<ServerCheckGroup>;
}

async function moveCheckToGroup(
  serverUrl: string,
  apiKey: string,
  checkHashId: string,
  groupHashId: string | null
): Promise<void> {
  const res = await fetch(`${serverUrl}/api/checks/${checkHashId}/group`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ groupHashId }),
  });
  if (!res.ok) {
    throw new Error(`Failed to move check to group: ${await res.text()}`);
  }
}

// ── Diff logic ──────────────────────────────────────────────────────────

function computeDiff(
  local: ResolvedCheck[],
  server: ServerCheck[]
): DiffEntry[] {
  return local.map((l) => {
    // Match by exact name, or by legacy "suite / name" format
    const remote = server.find((s) => s.name === l.name)
      ?? (l.suite ? server.find((s) => s.name === `${l.suite} / ${l.name}`) : undefined);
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
    // Suite comparison
    if (l.executionMode === "project" && l.suite !== remote.suite) {
      changes.push(`suite: ${remote.suite || "none"} → ${l.suite}`);
    }
    // Execution mode change
    if (l.executionMode !== (remote.executionMode || "script")) {
      changes.push(`mode: ${remote.executionMode || "script"} → ${l.executionMode}`);
    }

    if (l.executionMode === "script") {
      // For script checks, always sync script content
      changes.push("script synced");
    }

    if (changes.length === 0) {
      return { action: "unchanged" as const, local: l, remote };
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
