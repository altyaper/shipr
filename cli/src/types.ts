export interface ShiprConfig {
  checksDir: string;
  environment: string;
  scheduleInterval: number;
  tags: string[];
}

export interface CheckDefinition {
  name: string;
  script?: string;
  suite?: string;
  command?: string;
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

export interface SuiteDefinition {
  suite: string;
  testDir: string;
  command: (specPath: string) => string;
  environment?: string;
  scheduleInterval?: number | null;
  tags?: string[];
  alertPolicy?: "global" | "custom";
  alertChannelIds?: string[];
  degradationThresholds?: CheckDefinition["degradationThresholds"];
}

export interface ResolvedCheck {
  name: string;
  scriptContent: string;
  scriptPath: string;
  environment: string;
  scheduleInterval: number | null;
  tags: string[];
  suite?: string;
  command?: string;
  executionMode: "script" | "project";
  alertPolicy?: "global" | "custom";
  alertChannelIds?: string[];
  degradationThresholds?: CheckDefinition["degradationThresholds"];
}

export function defineConfig(config: Partial<ShiprConfig>): Partial<ShiprConfig> {
  return config;
}

export function defineCheck(check: CheckDefinition): CheckDefinition {
  return check;
}

export function defineSuite(suite: SuiteDefinition): SuiteDefinition {
  return suite;
}
