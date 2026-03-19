import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

export interface RunCheckRequest {
  script: string;
  environment: string;
  checkHashId?: string;
}

export interface RunCheckResponse {
  jobId: string;
}

export type JobStatus = "queued" | "running" | "completed" | "failed";

export interface JobResult {
  status: JobStatus;
  logs?: string;
  error?: string;
}

export async function runCheck(payload: RunCheckRequest): Promise<RunCheckResponse> {
  const { data } = await client.post<RunCheckResponse>("/run-check", payload);
  return data;
}

export async function getJobStatus(jobId: string): Promise<JobResult> {
  const { data } = await client.get<JobResult>(`/job/${jobId}`);
  return data;
}

// --- Save/Get Check ---

export interface SaveCheckRequest {
  name: string;
  script: string;
  environment: string;
  scheduleInterval?: number | null;
  alertPolicy?: AlertPolicy;
  alertConfig?: CheckAlertConfig | null;
  setupScriptHashId?: string | null;
  tags?: string[];
  hashId?: string;
}

export interface SaveCheckResponse {
  hashId: string;
  id: number;
}

export interface SavedCheck {
  hashId: string;
  id: number;
  name: string;
  script: string;
  environment: string;
  previousRunStatus: string | null;
  scheduleInterval: number | null;
  alertPolicy: AlertPolicy;
  alertConfig: CheckAlertConfig | null;
  setupScriptHashId: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CheckRun {
  id: number;
  status: string;
  durationMs: number | null;
  createdAt: string;
}

export interface CheckSummary {
  hashId: string;
  id: number;
  name: string;
  environment: string;
  previousRunStatus: string | null;
  scheduleInterval: number | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  recentRuns: CheckRun[];
}

export async function listChecks(): Promise<CheckSummary[]> {
  const { data } = await client.get<CheckSummary[]>("/checks");
  return data;
}

export async function saveCheck(payload: SaveCheckRequest): Promise<SaveCheckResponse> {
  const { hashId, ...body } = payload;
  if (hashId) {
    const { data } = await client.put<SaveCheckResponse>(`/checks/${hashId}`, body);
    return data;
  }
  const { data } = await client.post<SaveCheckResponse>("/checks", body);
  return data;
}

export async function deleteCheck(hashId: string): Promise<void> {
  await client.delete(`/checks/${hashId}`);
}

export async function getCheck(hashId: string): Promise<SavedCheck> {
  const { data } = await client.get<SavedCheck>(`/checks/${hashId}`);
  return data;
}

// --- Check Runs ---

export type RunPeriod = "1h" | "3h" | "24h" | "7d" | "30d";

export interface CheckRunPoint {
  hashId: string;
  status: string;
  durationMs: number | null;
  createdAt: string;
}

export async function getCheckRuns(hashId: string, period: RunPeriod): Promise<CheckRunPoint[]> {
  const { data } = await client.get<CheckRunPoint[]>(`/checks/${hashId}/runs`, {
    params: { period },
  });
  return data;
}

export async function getCheckRunsRange(hashId: string, start: string, end: string): Promise<CheckRunPoint[]> {
  const { data } = await client.get<CheckRunPoint[]>(`/checks/${hashId}/runs`, {
    params: { start, end },
  });
  return data;
}

// --- Events ---

export interface ConsoleEntry {
  level: string;
  text: string;
  timestamp: string;
}

export interface NetworkEntry {
  url: string;
  method: string;
  status: number;
  resourceType: string;
  durationMs: number;
}

export interface NavigationEntry {
  url: string;
  domainLookupMs: number;
  connectionMs: number;
  secureConnectionMs: number;
  requestMs: number;
  responseMs: number;
}

export interface TestStep {
  title: string;
  category: string;
  duration: number;
  error?: { message: string; stack?: string };
  steps?: TestStep[];
}

export interface PlaywrightTestReport {
  suites: Array<{
    title: string;
    specs: Array<{
      title: string;
      tests: Array<{
        title: string;
        status: "passed" | "failed" | "timedOut" | "skipped";
        duration: number;
        error?: { message: string; stack?: string };
        steps: TestStep[];
      }>;
    }>;
  }>;
  screenshots: Array<{ name: string; body: string }>;
}

export interface CheckEvent {
  id: number;
  hashId: string;
  checkHashId: string;
  checkName: string;
  checkEnvironment: string;
  status: string;
  durationMs: number | null;
  logs: string | null;
  report: PlaywrightTestReport | null;
  consoleLogs: ConsoleEntry[] | null;
  networkLogs: NetworkEntry[] | null;
  navigations: NavigationEntry[] | null;
  createdAt: string;
}

export async function listEvents(): Promise<CheckEvent[]> {
  const { data } = await client.get<CheckEvent[]>("/events");
  return data;
}

export async function getEvent(hashId: string): Promise<CheckEvent> {
  const { data } = await client.get<CheckEvent>(`/events/${hashId}`);
  return data;
}

// --- Check Alert Override ---

export type AlertPolicy = "global" | "custom";

export interface CheckAlertConfig {
  consecutiveFailures: number;
  maxReminders: number;
  reminderIntervalMinutes: number;
}

// --- Alerts ---

export type AlertChannelType = "email";

export interface AlertChannel {
  id: string;
  type: AlertChannelType;
  destination: string;
  enabled: boolean;
}

export interface AlertsConfig {
  escalation: { consecutiveFailures: number };
  reminders: { maxReminders: number; intervalMinutes: number };
  channels: AlertChannel[];
}

export async function getAlertsConfig(): Promise<AlertsConfig> {
  const { data } = await client.get<AlertsConfig>("/alerts/config");
  return data;
}

export async function saveAlertsConfig(payload: AlertsConfig): Promise<AlertsConfig> {
  const { data } = await client.put<AlertsConfig>("/alerts/config", payload);
  return data;
}

export async function testEmail(to: string): Promise<{ ok: boolean; message: string }> {
  const { data } = await client.post<{ ok: boolean; message: string }>("/test-email", { to });
  return data;
}

// --- Setup Scripts ---

export interface SetupScriptSummary {
  hashId: string;
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SetupScript {
  hashId: string;
  id: number;
  name: string;
  script: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaveSetupScriptRequest {
  name: string;
  script: string;
  description?: string | null;
  hashId?: string;
}

export interface SaveSetupScriptResponse {
  hashId: string;
  id: number;
}

export async function listSetupScripts(): Promise<SetupScriptSummary[]> {
  const { data } = await client.get<SetupScriptSummary[]>("/setup-scripts");
  return data;
}

export async function getSetupScript(hashId: string): Promise<SetupScript> {
  const { data } = await client.get<SetupScript>(`/setup-scripts/${hashId}`);
  return data;
}

export async function saveSetupScript(payload: SaveSetupScriptRequest): Promise<SaveSetupScriptResponse> {
  const { hashId, ...body } = payload;
  if (hashId) {
    const { data } = await client.put<SaveSetupScriptResponse>(`/setup-scripts/${hashId}`, body);
    return data;
  }
  const { data } = await client.post<SaveSetupScriptResponse>("/setup-scripts", body);
  return data;
}

export async function deleteSetupScript(hashId: string): Promise<void> {
  await client.delete(`/setup-scripts/${hashId}`);
}
