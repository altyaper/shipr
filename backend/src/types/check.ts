import type { PlaywrightTestReport, ConsoleEntry, NetworkEntry, NavigationEntry } from "./job";

export type AlertPolicy = "global" | "custom";

export interface CheckAlertConfig {
  consecutiveFailures: number;
  maxReminders: number;
  reminderIntervalMinutes: number;
}

export interface Check {
  id: number;
  hashId: string;
  name: string;
  scriptContent: string;
  environment: string;
  userId: string;
  previousRunStatus: string | null;
  scheduleInterval: number | null;
  alertPolicy: AlertPolicy;
  alertConfig: CheckAlertConfig | null;
  setupScriptHashId: string | null;
  tags: string[];
  lastScheduledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCheckRequest {
  name: string;
  script: string;
  environment?: string;
  scheduleInterval?: number | null;
  alertPolicy?: AlertPolicy;
  alertConfig?: CheckAlertConfig | null;
  setupScriptHashId?: string | null;
  tags?: string[];
}

export interface SetupScript {
  id: number;
  hashId: string;
  name: string;
  scriptContent: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSetupScriptRequest {
  name: string;
  script: string;
  description?: string | null;
}

export interface CreateCheckResponse {
  hashId: string;
  id: number;
}

export interface CheckRun {
  id: number;
  hashId: string;
  checkHashId: string;
  status: string;
  durationMs: number | null;
  logs?: string;
  report?: PlaywrightTestReport;
  consoleLogs?: ConsoleEntry[];
  networkLogs?: NetworkEntry[];
  navigations?: NavigationEntry[];
  createdAt: Date;
}

export interface GetCheckResponse {
  hashId: string;
  id: number;
  name: string;
  script: string;
  environment: string;
  scheduleInterval: number | null;
  createdAt: string;
  updatedAt: string;
}
