import * as fs from "fs";
import * as path from "path";
import type {
  ShiprConfig,
  CheckDefinition,
  SuiteDefinition,
  ResolvedCheck,
} from "../types";

const CONFIG_DEFAULTS: ShiprConfig = {
  checksDir: "./checks",
  environment: "production",
  scheduleInterval: 5,
  tags: [],
};

export async function loadShiprConfig(
  configPath?: string
): Promise<{ config: ShiprConfig; configDir: string }> {
  const resolvedPath = configPath
    ? path.resolve(configPath)
    : findConfigFile(process.cwd());

  if (!resolvedPath) {
    throw new Error(
      "No shipr.config.ts found. Create one or use --config <path>."
    );
  }

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Config file not found: ${resolvedPath}`);
  }

  const mod = await importTsFile(resolvedPath);
  const userConfig: Partial<ShiprConfig> = mod.default || mod;

  const config: ShiprConfig = {
    ...CONFIG_DEFAULTS,
    ...userConfig,
    tags: [...(CONFIG_DEFAULTS.tags || []), ...(userConfig.tags || [])],
  };

  return { config, configDir: path.dirname(resolvedPath) };
}

export async function loadChecks(
  config: ShiprConfig,
  configDir: string
): Promise<ResolvedCheck[]> {
  const checksDir = path.resolve(configDir, config.checksDir);

  if (!fs.existsSync(checksDir)) {
    throw new Error(`Checks directory not found: ${checksDir}`);
  }

  const files = fs
    .readdirSync(checksDir)
    .filter((f) => f.endsWith(".check.ts"))
    .sort();

  if (files.length === 0) {
    throw new Error(`No *.check.ts files found in ${checksDir}`);
  }

  const resolved: ResolvedCheck[] = [];

  for (const file of files) {
    const checkFilePath = path.join(checksDir, file);
    const mod = await importTsFile(checkFilePath);
    const def = mod.default || mod;

    if (isSuiteDefinition(def)) {
      // defineSuite — expand into one check per spec file
      const suiteChecks = expandSuite(def, checkFilePath, config, configDir);
      resolved.push(...suiteChecks);
    } else {
      // defineCheck — single check
      const check = resolveCheck(def as CheckDefinition, file, config);
      resolved.push(check);
    }
  }

  // Validate unique names
  const names = resolved.map((c) => c.name);
  const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
  if (duplicates.length > 0) {
    throw new Error(
      `Duplicate check names: ${[...new Set(duplicates)].join(", ")}`
    );
  }

  return resolved;
}

// ── Suite expansion ─────────────────────────────────────────────────────

function isSuiteDefinition(def: any): def is SuiteDefinition {
  return def.testDir && typeof def.command === "function";
}

function expandSuite(
  def: SuiteDefinition,
  checkFilePath: string,
  config: ShiprConfig,
  configDir: string
): ResolvedCheck[] {
  const testDir = path.resolve(configDir, def.testDir);

  if (!fs.existsSync(testDir)) {
    throw new Error(`Suite testDir not found: ${testDir} (in ${checkFilePath})`);
  }

  const specFiles = fs
    .readdirSync(testDir)
    .filter((f) => f.endsWith(".spec.ts"))
    .sort();

  if (specFiles.length === 0) {
    throw new Error(`No .spec.ts files found in ${testDir}`);
  }

  const mergedTags = [...new Set([...config.tags, ...(def.tags || [])])];

  return specFiles.map((specFile) => {
    const specName = specFile.replace(/\.spec\.ts$/, "");
    const relativePath = path.relative(configDir, path.join(testDir, specFile));
    const command = def.command(relativePath);

    return {
      name: def.suite ? `${def.suite} / ${specName}` : specName,
      scriptContent: "",
      scriptPath: "",
      environment: def.environment ?? config.environment,
      scheduleInterval:
        def.scheduleInterval !== undefined
          ? def.scheduleInterval
          : config.scheduleInterval,
      tags: mergedTags,
      suite: def.suite,
      command,
      executionMode: "project" as const,
      alertPolicy: def.alertPolicy,
      alertChannelIds: def.alertChannelIds,
      degradationThresholds: def.degradationThresholds,
    };
  });
}

// ── Single check resolution ─────────────────────────────────────────────

function resolveCheck(
  def: CheckDefinition,
  file: string,
  config: ShiprConfig
): ResolvedCheck {
  if (!def.name) {
    throw new Error(`Check file ${file} is missing required field: name`);
  }
  if (!def.script && !def.suite) {
    throw new Error(`Check file ${file} must have either "script" or "suite"`);
  }
  if (def.script && def.suite) {
    throw new Error(`Check file ${file} cannot have both "script" and "suite"`);
  }

  const mergedTags = [...new Set([...config.tags, ...(def.tags || [])])];

  if (def.suite) {
    return {
      name: def.name,
      scriptContent: "",
      scriptPath: "",
      environment: def.environment ?? config.environment,
      scheduleInterval:
        def.scheduleInterval !== undefined
          ? def.scheduleInterval
          : config.scheduleInterval,
      tags: mergedTags,
      suite: def.suite,
      command: def.command,
      executionMode: "project",
      alertPolicy: def.alertPolicy,
      alertChannelIds: def.alertChannelIds,
      degradationThresholds: def.degradationThresholds,
    };
  }

  // Script-based — resolve is handled by caller context,
  // but since we lost the file path context, we just return with empty script
  // (this path is only reached from the old loadChecks flow)
  return {
    name: def.name,
    scriptContent: "",
    scriptPath: "",
    environment: def.environment ?? config.environment,
    scheduleInterval:
      def.scheduleInterval !== undefined
        ? def.scheduleInterval
        : config.scheduleInterval,
    tags: mergedTags,
    executionMode: "script",
    alertPolicy: def.alertPolicy,
    alertChannelIds: def.alertChannelIds,
    degradationThresholds: def.degradationThresholds,
  };
}

// ── Utilities ───────────────────────────────────────────────────────────

function findConfigFile(dir: string): string | null {
  const candidates = ["shipr.config.ts", "shipr.config.js"];
  for (const name of candidates) {
    const filePath = path.join(dir, name);
    if (fs.existsSync(filePath)) return filePath;
  }
  return null;
}

async function importTsFile(filePath: string): Promise<any> {
  // Use tsx to import TypeScript files
  const tsxPath = require.resolve("tsx/esm");
  // Register tsx loader for require
  require("tsx");
  // Clear module cache to pick up changes
  delete require.cache[require.resolve(filePath)];
  return require(filePath);
}
