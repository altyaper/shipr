# Shipr — Project-Based Deploy

## Context

Shipr currently runs checks by sending a single script string to a Docker container. This works for self-contained Playwright scripts but fails for real-world test projects like `e2e-testing-library`, which have deep dependency trees: fixtures, Page Object Models, flows, config files, path aliases, and custom auth/setup.

We need a new execution mode where the CLI uploads the entire project as a tarball and the backend runs `npx playwright test` inside that project, using the project's own `playwright.config.ts`.

## How It Works

### User-Facing Flow

1. User creates a `shipr.config.ts` in their project root:

```ts
import { defineConfig } from "shipr";

export default defineConfig({
  checksDir: "./checks",
  environment: "production",
  scheduleInterval: 5,
  tags: [],
});
```

2. User creates check definitions that reference a **suite type** instead of a script file:

```ts
// checks/enterprise.check.ts
import { defineCheck } from "shipr";

export default defineCheck({
  name: "Enterprise Suite",
  suite: "enterprise",         // NEW: maps to PLAYWRIGHT_TEST_TYPE
  tags: ["enterprise", "critical"],
  scheduleInterval: null,      // manual only
});
```

```ts
// checks/lite.check.ts
import { defineCheck } from "shipr";

export default defineCheck({
  name: "Lite Suite",
  suite: "lite",
  tags: ["lite"],
});
```

3. User deploys:

```bash
shipr deploy              # deploys check definitions only (same as today)
shipr deploy --upload      # also uploads the project tarball
```

4. User runs a deployed project check:

```bash
shipr run --check <hashId>   # runs the check using the uploaded project
```

Or checks run on schedule via Shipr's scheduler.

### Check Definition Changes

The `CheckDefinition` type gains a new `suite` field as an alternative to `script`:

```ts
export interface CheckDefinition {
  name: string;
  script?: string;              // for single-script checks (existing)
  suite?: string;               // for project-based checks (NEW)
  environment?: string;
  scheduleInterval?: number | null;
  tags?: string[];
  // ... existing fields
}
```

A check has either `script` (single file) or `suite` (project-based), not both.

## Backend Changes

### New Endpoint: `POST /api/project/upload`

Accepts a tarball upload of the project. Stores it for later execution.

```
POST /api/project/upload
Content-Type: multipart/form-data
Authorization: Bearer sk_...

Body: tarball file (project.tar.gz)

Response: { "projectId": "abc123", "size": "2.4 MB", "files": 142 }
```

**Storage:** Tarballs are stored in a configurable directory (default: `./data/projects/`) keyed by user ID and a content hash. Only the latest upload per user is kept.

**Size limit:** 50 MB max (configurable). The tarball excludes `node_modules/`, `.git/`, and other large directories — the CLI handles this before uploading.

### New Endpoint: `POST /api/run-project`

Runs a check using the uploaded project instead of a single script.

```
POST /api/run-project
Content-Type: application/json
Authorization: Bearer sk_...

{
  "suite": "enterprise",
  "environment": "production",
  "checkHashId": "abc123",
  "envVars": { "PLAYWRIGHT_TEST_TAG": "@projects" }
}

Response: { "jobId": "..." }
```

### Check Model Changes

The `Check` model gains:

```
suite         STRING(100)    nullable    -- suite type (e.g., "enterprise", "lite")
executionMode STRING(20)     default: "script"  -- "script" or "project"
```

When `executionMode` is `"project"`, the runner uses the uploaded project tarball instead of `scriptContent`.

### Runner Changes — `executeProjectJobAsync()`

New function alongside the existing `executePlaywrightJobAsync()`:

1. **Extract tarball** to a temp directory
2. **Run `npm install`** (or `yarn install` if `yarn.lock` exists) inside Docker
3. **Set env vars:**
   - `PLAYWRIGHT_TEST_TYPE={suite}` — selects the suite
   - `ENVIRONMENT={environment}`
   - `CI=true`
   - All user-defined env vars from Settings
   - All CLI-provided env vars
4. **Run `npx playwright test`** using the project's own config
5. **Parse results** — same report parsing as existing runner (JSON report, screenshots, traces)
6. **Stream logs** — same WebSocket streaming as existing runner

```
docker run --rm \
  -v {extractedDir}:/app/project \
  -w /app/project \
  -e PLAYWRIGHT_TEST_TYPE=enterprise \
  -e ENVIRONMENT=production \
  -e CI=true \
  -e PLAYWRIGHT_JSON_OUTPUT_NAME=/app/project/report.json \
  {envFlags...} \
  artprod.dev.bloomberg.com/ds/playwright:1.52 \
  sh -c "npm install && npx playwright test --reporter=list,json"
```

**Key difference from script mode:** The Docker container mounts the full project directory instead of a single spec file. It runs `npm install` first to install dependencies, then runs tests using the project's own `playwright.config.ts`.

### Docker Image

The existing `artprod.dev.bloomberg.com/ds/playwright:1.52` image should work since it has Node.js and Playwright. The project's `npm install` handles project-specific dependencies.

## CLI Changes

### `shipr deploy --upload`

New `--upload` flag triggers project upload after deploying check definitions:

1. Deploy check definitions (existing flow)
2. Create tarball of the project directory:
   - Respects `.gitignore` rules
   - Always excludes: `node_modules/`, `.git/`, `.auth/`, `*.tar.gz`
   - Includes: all source files, configs, `package.json`, `yarn.lock`/`package-lock.json`
3. Upload tarball to `POST /api/project/upload`
4. Print upload summary (size, file count)

### Updated `shipr run`

When running a project-based check:

```bash
# Run by check hashId (looks up suite from check config)
shipr run --check <hashId>

# Run a suite directly (ad-hoc, no check association)
shipr run --suite enterprise -e PLAYWRIGHT_TEST_TAG=@projects
```

New `--suite` flag calls `POST /api/run-project` instead of `POST /api/run-check`.

### Check definition validation

During `shipr deploy`, validate:
- Checks with `suite` must not have `script`
- Checks with `script` must not have `suite`
- Suite names should be non-empty strings

## File Changes

### New Files

**Backend:**
- `backend/src/routes/projects.ts` — upload endpoint
- `backend/src/services/projectRunner.ts` — project execution logic

**Backend migration:**
- `backend/scripts/migrations/026_add_check_execution_mode.sql`

**CLI:**
- Update `cli/src/types.ts` — add `suite` to `CheckDefinition`
- Update `cli/src/commands/deploy.ts` — add `--upload` and tarball logic
- Update `cli/src/commands/run.ts` — add `--suite` flag

### Modified Files

**Backend:**
- `backend/src/index.ts` — register `/api/project` routes
- `backend/src/routes/checks.ts` — accept `suite` and `executionMode` in create/update
- `backend/src/models/Check.ts` — add `suite`, `executionMode` columns
- `backend/src/queue/jobQueue.ts` — add `addProjectJob()` function
- `backend/src/types/check.ts` — add fields to `CreateCheckRequest`

**CLI:**
- `cli/src/helpers/configLoader.ts` — validate suite vs script
- `cli/src/index.ts` — add `--suite` to run command

## Tarball Strategy

The CLI creates the tarball using Node.js `tar` package:

```ts
// Exclude patterns (always)
const EXCLUDE = [
  "node_modules",
  ".git",
  ".auth",
  "*.tar.gz",
  ".env",            // secrets stay local
  "playwright-output",
  "reports",
];
```

The `.gitignore` file is also respected. Final tarball is gzipped.

**Why tarball over git clone:** No need for the server to have git credentials or network access to the repo. Works from any machine, even without git. Simpler and more portable.

## Example: e2e-testing-library Integration

```
e2e-testing-library/
├── shipr.config.ts              # NEW
├── checks/
│   ├── enterprise.check.ts      # NEW
│   ├── lite.check.ts            # NEW
│   └── serviceMapping.check.ts  # NEW
├── tests/
│   ├── enterprise/
│   ├── lite/
│   └── serviceMapping/
├── playwright.config.ts         # existing
├── package.json                 # existing
└── ...
```

**shipr.config.ts:**
```ts
import { defineConfig } from "shipr";

export default defineConfig({
  checksDir: "./checks",
  environment: "production",
  tags: ["bquant"],
});
```

**checks/enterprise.check.ts:**
```ts
import { defineCheck } from "shipr";

export default defineCheck({
  name: "BQuant Enterprise Suite",
  suite: "enterprise",
  tags: ["enterprise"],
  scheduleInterval: null,
});
```

**Deploy and run:**
```bash
cd e2e-testing-library

# Login (one-time)
shipr login

# Deploy check definitions + upload project
shipr deploy --upload

# Run enterprise suite
shipr run --suite enterprise

# Run with tag filter
shipr run --suite lite -e PLAYWRIGHT_TEST_TAG=@projects
```

## Verification

1. `shipr deploy --upload --preview` — verify it shows check diff + tarball size without deploying
2. `shipr deploy --upload` — verify checks are created and tarball is uploaded
3. `shipr run --suite enterprise` — verify it submits a project job, polls, and prints results
4. `shipr checks list` — verify deployed checks show with `executionMode: project`
5. Modify a spec file, re-deploy with `--upload` — verify the tarball is re-uploaded
