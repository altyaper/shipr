# Shipr CLI — Deploy Command Design

## Context

Users need a way to define checks as code in their repo and deploy them to Shipr — similar to infrastructure-as-code. Currently checks are created through the web UI only. The CLI already supports `login`, `run`, and `checks` commands.

Inspired by [Checkly's `checkly deploy`](https://www.checklyhq.com/docs/cli/checkly-deploy/), adapted to Shipr's existing check model.

## Config File — `shipr.config.ts`

Lives at the project root. Sets project-wide defaults:

```ts
import { defineConfig } from "shipr";

export default defineConfig({
  checksDir: "./checks",          // where to scan for *.check.ts
  environment: "production",      // default environment
  scheduleInterval: 5,            // default schedule in minutes
  tags: [],                       // default tags applied to all checks
});
```

- `serverUrl` and `apiKey` come from `~/.shipr/config.json` (set by `shipr login`), not the config file — keeps secrets out of the repo.
- `defineConfig` is an identity function providing TypeScript autocompletion.

## Check Files — `*.check.ts`

Each file in `checksDir` exports a single check definition:

```ts
// checks/homepage.check.ts
import { defineCheck } from "shipr";

export default defineCheck({
  name: "Homepage loads",
  script: "./scripts/homepage.spec.ts",   // relative to this file
  environment: "production",              // overrides config default
  scheduleInterval: 2,                    // overrides config default
  tags: ["critical", "frontend"],         // merged with config tags
});
```

**Required fields:** `name`, `script`. Everything else inherits from `shipr.config.ts`.

**Available fields:**
- `name` (string, required) — unique check name, used to match with server
- `script` (string, required) — path to a `.spec.ts` Playwright script file
- `environment` (string) — target environment
- `scheduleInterval` (number | null) — schedule in minutes, null for manual
- `tags` (string[]) — merged with config-level tags
- `alertPolicy` ("global" | "custom")
- `alertChannelIds` (string[])
- `degradationThresholds` (object | null)

## Deploy Command — `shipr deploy`

### Flow

1. Load `shipr.config.ts` (or `--config <path>`)
2. Scan `checksDir` for all `*.check.ts` files
3. Read each check definition, resolve script file paths, read script contents
4. Merge check-level overrides with config defaults
5. Fetch existing checks from `GET /api/checks`
6. Match by `name` — classify each as **create**, **update**, or **unchanged**
7. Show a summary diff
8. If `--preview`, stop here. Otherwise prompt for confirmation (skip with `--force`)
9. Execute creates via `POST /api/checks`, updates via `PUT /api/checks/:hashId`
10. Warn about server checks not found locally (orphans)
11. Print final summary with counts

### Flags

| Flag | Short | Description |
|------|-------|-------------|
| `--preview` | `-p` | Show what would change, don't deploy |
| `--force` | `-f` | Skip confirmation prompt (for CI/CD) |
| `--config <path>` | | Use alternate config file |
| `--env <KEY=VALUE>` | `-e` | Override environment variables |

### Output Example

```
Deploying to http://localhost:3000...

  + Homepage loads          (new, schedule: 5min, env: production)
  ~ Login flow             (updated: script changed, schedule: 5min → 2min)
  = API health check       (unchanged)

  ⚠ 1 server check not in local config: "Legacy check"

Summary: 1 new, 1 updated, 1 unchanged
Deploy? (y/N) y

✔ Deployed 2 checks successfully.
```

### Matching Logic

- Checks are matched by `name` (case-sensitive, must be unique)
- A check is "updated" if any field differs (script content, environment, schedule, tags, etc.)
- A check is "unchanged" if all fields match the server version
- Server checks not found in local config files are listed as orphan warnings (not deleted)

## File Structure

```
cli/
├── src/
│   ├── index.ts                  # Entry point + defineConfig/defineCheck exports
│   ├── types.ts                  # ShiprConfig, CheckDefinition type definitions
│   ├── config.ts                 # ~/.shipr/config.json (login credentials)
│   ├── commands/
│   │   ├── login.ts
│   │   ├── run.ts
│   │   ├── checks.ts
│   │   └── deploy.ts             # Deploy command logic
│   └── helpers/
│       └── configLoader.ts       # Load shipr.config.ts, scan *.check.ts, resolve scripts
```

### `types.ts`

```ts
export interface ShiprConfig {
  checksDir: string;
  environment: string;
  scheduleInterval: number;
  tags: string[];
}

export interface CheckDefinition {
  name: string;
  script: string;
  environment?: string;
  scheduleInterval?: number | null;
  tags?: string[];
  alertPolicy?: "global" | "custom";
  alertChannelIds?: string[];
  degradationThresholds?: {
    maxDurationMs?: number;
    maxNetworkErrorRate?: number;
    maxConsoleErrors?: number;
    maxStepDurationMs?: number;
    maxSlowNetworkRequestsRate?: number;
  } | null;
}

export interface ResolvedCheck extends Required<Omit<CheckDefinition, 'script'>> {
  scriptContent: string;     // actual file contents
  scriptPath: string;        // resolved absolute path
}
```

### `configLoader.ts`

Responsibilities:
- Load and validate `shipr.config.ts` via `tsx` (dynamic import of TypeScript)
- Scan `checksDir` for all `*.check.ts` files
- Dynamically import each check file to get the `CheckDefinition`
- Resolve `script` paths relative to the check file, read file contents
- Merge check-level fields with config defaults (check overrides win, tags are merged)
- Return array of `ResolvedCheck` objects

### `deploy.ts`

Responsibilities:
- Call `configLoader` to get all resolved checks
- Fetch existing server checks via `GET /api/checks`
- Compute diff by matching on `name`
- Display formatted diff output
- If not `--preview`, prompt for confirmation (unless `--force`)
- Execute `POST /api/checks` for new checks, `PUT /api/checks/:hashId` for updates
- Print orphan warnings and final summary

## Dependencies

**New:** `tsx` — needed to dynamically import `.ts` config and check files at runtime.

## Files to Create

1. `cli/src/types.ts`
2. `cli/src/helpers/configLoader.ts`
3. `cli/src/commands/deploy.ts`

## Files to Modify

1. `cli/src/index.ts` — add deploy command, export `defineConfig`/`defineCheck`
2. `cli/package.json` — add `tsx` dependency

## Verification

1. Create a `shipr.config.ts` and a `checks/` dir with a `.check.ts` file
2. `shipr deploy --preview` — verify it shows the diff correctly
3. `shipr deploy` — verify it creates/updates checks on the server
4. Modify a check file and re-deploy — verify it detects the update
5. `shipr deploy --force` — verify it skips the confirmation prompt
