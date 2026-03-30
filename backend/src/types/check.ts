import type { PlaywrightTestReport, ConsoleEntry, NetworkEntry, NavigationEntry } from "./job";

export type CheckRunStatus = "healthy" | "degraded" | "failed";

export interface DegradationEvent {
  metric: string;
  actualValue: number;
  threshold: number;
  severity: "warning";
  message: string;
}

export interface DegradationThresholds {
  maxDurationMs: number;
  maxNetworkErrorRate: number;
  maxConsoleErrors: number;
  maxStepDurationMs: number;
  maxSlowNetworkRequestsRate: number;
}

export type AlertChannelType = "email" | "webhook";

export interface AlertChannelRecord {
  id: number;
  hashId: string;
  type: AlertChannelType;
  name: string;
  config: Record<string, any>;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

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
  userId: number | null;
  previousRunStatus: string | null;
  scheduleInterval: number | null;
  alertPolicy: AlertPolicy;
  alertConfig: CheckAlertConfig | null;
  alertChannelIds: string[];
  degradationThresholds: DegradationThresholds | null;
  suite: string | null;
  command: string | null;
  executionMode: string;
  isActive: boolean;
  groupId: number | null;
  tags: string[];
  lastScheduledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCheckRequest {
  name: string;
  script?: string;
  suite?: string;
  command?: string;
  executionMode?: "script" | "project";
  environment?: string;
  scheduleInterval?: number | null;
  alertPolicy?: AlertPolicy;
  alertConfig?: CheckAlertConfig | null;
  alertChannelIds?: string[];
  degradationThresholds?: DegradationThresholds | null;
  tags?: string[];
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
  retryCount?: number;
  logs?: string;
  report?: PlaywrightTestReport;
  consoleLogs?: ConsoleEntry[];
  networkLogs?: NetworkEntry[];
  navigations?: NavigationEntry[];
  degradationReasons?: DegradationEvent[];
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
