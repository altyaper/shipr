import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

// --- Auth ---

export interface AuthUser {
  hashId: string;
  email: string;
  avatarUrl: string | null;
  isEmailConfirmed?: boolean;
}

export async function authSignup(email: string, password: string): Promise<{ message: string }> {
  const { data } = await client.post<{ message: string }>("/auth/signup", { email, password });
  return data;
}

export async function authLogin(email: string, password: string): Promise<{ user: AuthUser }> {
  const { data } = await client.post<{ user: AuthUser }>("/auth/login", { email, password });
  return data;
}

export async function authLogout(): Promise<void> {
  await client.post("/auth/logout");
}

export async function authMe(): Promise<AuthUser> {
  const { data } = await client.get<{ user: AuthUser }>("/auth/me");
  return data.user;
}

export async function authConfirmEmail(token: string): Promise<{ message: string; redirect: string }> {
  const { data } = await client.get<{ message: string; redirect: string }>("/auth/confirm-email", {
    params: { token },
  });
  return data;
}

export async function authResendConfirmation(email: string): Promise<{ message: string }> {
  const { data } = await client.post<{ message: string }>("/auth/resend-confirmation", { email });
  return data;
}

export async function authForgotPassword(email: string): Promise<{ message: string }> {
  const { data } = await client.post<{ message: string }>("/auth/forgot-password", { email });
  return data;
}

export async function authResetPassword(token: string, password: string): Promise<{ message: string }> {
  const { data } = await client.post<{ message: string }>("/auth/reset-password", { token, password });
  return data;
}

export async function authDeleteAccount(): Promise<void> {
  await client.delete("/auth/account");
}

// --- API Keys ---

export interface ApiKeyInfo {
  hashId: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
}

export interface ApiKeyCreated extends ApiKeyInfo {
  key: string;
}

export async function listApiKeys(): Promise<ApiKeyInfo[]> {
  const { data } = await client.get<ApiKeyInfo[]>("/auth/api-keys");
  return data;
}

export async function createApiKey(name: string): Promise<ApiKeyCreated> {
  const { data } = await client.post<ApiKeyCreated>("/auth/api-keys", { name });
  return data;
}

export async function deleteApiKey(hashId: string): Promise<void> {
  await client.delete(`/auth/api-keys/${hashId}`);
}

// --- Checks ---

export interface RunCheckRequest {
  script: string;
  environment: string;
  checkHashId?: string;
}

export interface RunCheckResponse {
  jobId: string;
}

export type JobStatus = "queued" | "running" | "healthy" | "degraded" | "failed";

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

// --- Degradation ---

export interface DegradationThresholds {
  maxDurationMs: number;
  maxNetworkErrorRate: number;
  maxConsoleErrors: number;
  maxStepDurationMs: number;
  maxSlowNetworkRequestsRate: number;
}

export interface DegradationEvent {
  metric: string;
  actualValue: number;
  threshold: number;
  severity: "warning";
  message: string;
}

// --- Save/Get Check ---

export interface SaveCheckRequest {
  name: string;
  script: string;
  environment: string;
  scheduleInterval?: number | null;
  alertPolicy?: AlertPolicy;
  alertConfig?: CheckAlertConfig | null;
  alertChannelIds?: string[];
  degradationThresholds?: DegradationThresholds | null;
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
  alertChannelIds: string[];
  degradationThresholds: DegradationThresholds | null;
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
  alertChannelIds: string[];
  degradationThresholds: DegradationThresholds | null;
  hasScript: boolean;
  isActive: boolean;
  groupHashId: string | null;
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

// --- Check Groups ---

export interface CheckGroup {
  hashId: string;
  name: string;
  createdAt: string;
}

export async function listCheckGroups(): Promise<CheckGroup[]> {
  const { data } = await client.get<CheckGroup[]>("/check-groups");
  return data;
}

export async function createCheckGroup(name: string): Promise<CheckGroup> {
  const { data } = await client.post<CheckGroup>("/check-groups", { name });
  return data;
}

export async function deleteCheckGroup(hashId: string): Promise<void> {
  await client.delete(`/check-groups/${hashId}`);
}

export async function moveCheckToGroup(checkHashId: string, groupHashId: string | null): Promise<void> {
  await client.patch(`/checks/${checkHashId}/group`, { groupHashId });
}

export async function setCheckActive(hashId: string, isActive: boolean): Promise<void> {
  await client.patch(`/checks/${hashId}/active`, { isActive });
}

export async function getCheck(hashId: string): Promise<SavedCheck> {
  const { data } = await client.get<SavedCheck>(`/checks/${hashId}`);
  return data;
}

export async function updateCheckAlertChannels(
  hashId: string,
  alertChannelIds: string[],
): Promise<{ hashId: string; alertChannelIds: string[] }> {
  const { data } = await client.patch<{ hashId: string; alertChannelIds: string[] }>(
    `/checks/${hashId}/alert-channels`,
    { alertChannelIds },
  );
  return data;
}

export async function bulkUpdateAlertChannel(
  checkHashIds: string[],
  channelId: string,
  action: "add" | "remove",
): Promise<void> {
  await client.post("/checks/bulk-alert-channel", { checkHashIds, channelId, action });
}

// --- Check Runs ---

export type RunPeriod = "1h" | "3h" | "24h" | "7d" | "30d";

export interface CheckRunPoint {
  hashId: string;
  status: string;
  durationMs: number | null;
  retryCount: number;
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

// --- Loading Metrics ---

export interface LoadingMetricsPoint {
  hashId: string;
  createdAt: string;
  ttfbMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}

export async function getLoadingMetrics(hashId: string, start: string, end: string): Promise<LoadingMetricsPoint[]> {
  const { data } = await client.get<LoadingMetricsPoint[]>(`/checks/${hashId}/loading`, {
    params: { start, end },
  });
  return data;
}

// --- Error Counts ---

export interface ErrorCountsPoint {
  hashId: string;
  createdAt: string;
  consoleErrors: number;
  networkErrors: number;
  scriptErrors: number;
  documentErrors: number;
}

export async function getErrorCounts(hashId: string, start: string, end: string): Promise<ErrorCountsPoint[]> {
  const { data } = await client.get<ErrorCountsPoint[]>(`/checks/${hashId}/errors`, {
    params: { start, end },
  });
  return data;
}

// --- Test Error Groups ---

export interface TestErrorGroup {
  message: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
  testNames: string[];
}

export async function getTestErrorGroups(hashId: string, start: string, end: string): Promise<TestErrorGroup[]> {
  const { data } = await client.get<TestErrorGroup[]>(`/checks/${hashId}/test-errors`, {
    params: { start, end },
  });
  return data;
}

// --- Materialized Test Error Groups ---

export type ErrorCategory = "locator" | "assertion" | "syntax" | "timeout" | "other";

export interface TestErrorGroupRecord {
  hashId: string;
  checkHashId: string;
  message: string;
  firstSeen: string;
  lastSeen: string;
  eventCount: number;
  errorCategory: ErrorCategory;
  status: string;
}

export async function getTestErrorGroupsList(checkHashId: string): Promise<TestErrorGroupRecord[]> {
  const { data } = await client.get<TestErrorGroupRecord[]>(`/checks/${checkHashId}/test-error-groups`);
  return data;
}

export async function archiveTestErrorGroup(checkHashId: string, groupHashId: string): Promise<void> {
  await client.patch(`/checks/${checkHashId}/test-error-groups/${groupHashId}/archive`);
}

export async function deleteTestErrorGroup(checkHashId: string, groupHashId: string): Promise<void> {
  await client.delete(`/checks/${checkHashId}/test-error-groups/${groupHashId}`);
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
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}

export interface TestStep {
  title: string;
  category: string;
  duration: number;
  error?: { message: string; stack?: string };
  steps?: TestStep[];
}

export interface TestResult {
  status: "passed" | "failed" | "timedOut" | "skipped";
  duration: number;
  error?: { message: string; stack?: string };
  steps: TestStep[];
}

export interface PlaywrightTestReport {
  suites: Array<{
    title: string;
    specs: Array<{
      title: string;
      tests: Array<{
        title: string;
        status: "passed" | "failed" | "timedOut" | "skipped";
        retryCount: number;
        results: TestResult[];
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
  degradationReasons: DegradationEvent[] | null;
  retryCount: number;
  createdAt: string;
}

export async function listEvents(params?: { limit?: number; offset?: number }): Promise<CheckEvent[]> {
  const { data } = await client.get<CheckEvent[]>("/events", { params });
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

export interface NotificationEvents {
  recovery: boolean;
  degradation: boolean;
  failure: boolean;
}

export type AlertChannelType = "email" | "webhook";

export interface AlertChannel {
  hashId: string;
  type: AlertChannelType;
  name: string;
  config: Record<string, any>;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAlertChannelPayload {
  type: AlertChannelType;
  name: string;
  config: Record<string, any>;
}

export interface UpdateAlertChannelPayload {
  name: string;
  config: Record<string, any>;
  enabled: boolean;
}

export async function listAlertChannels(): Promise<AlertChannel[]> {
  const { data } = await client.get<AlertChannel[]>("/alert-channels");
  return data;
}

export async function createAlertChannel(payload: CreateAlertChannelPayload): Promise<AlertChannel> {
  const { data } = await client.post<AlertChannel>("/alert-channels", payload);
  return data;
}

export async function getAlertChannel(hashId: string): Promise<AlertChannel> {
  const { data } = await client.get<AlertChannel>(`/alert-channels/${hashId}`);
  return data;
}

export async function updateAlertChannel(hashId: string, payload: UpdateAlertChannelPayload): Promise<AlertChannel> {
  const { data } = await client.put<AlertChannel>(`/alert-channels/${hashId}`, payload);
  return data;
}

export async function deleteAlertChannel(hashId: string): Promise<void> {
  await client.delete(`/alert-channels/${hashId}`);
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

export async function testWebhook(payload: { method: string; url: string; name: string; body?: string; headers?: { key: string; value: string }[] }): Promise<{ ok: boolean; status?: number; error?: string }> {
  const { data } = await client.post<{ ok: boolean; status?: number; error?: string }>("/alert-channels/test-webhook", payload);
  return data;
}

export async function testEmail(to: string): Promise<{ ok: boolean; message: string }> {
  const { data } = await client.post<{ ok: boolean; message: string }>("/test-email", { to });
  return data;
}

// --- Environment Variables ---

export interface EnvVariable {
  hashId: string;
  key: string;
  value: string | null;
  isSecret: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function listEnvVariables(): Promise<EnvVariable[]> {
  const { data } = await client.get<EnvVariable[]>("/env-variables");
  return data;
}

export async function createEnvVariable(payload: {
  key: string;
  value: string;
  isSecret: boolean;
}): Promise<EnvVariable> {
  const { data } = await client.post<EnvVariable>("/env-variables", payload);
  return data;
}

export async function updateEnvVariable(
  hashId: string,
  payload: { key: string; value?: string },
): Promise<EnvVariable> {
  const { data } = await client.put<EnvVariable>(
    `/env-variables/${hashId}`,
    payload,
  );
  return data;
}

export async function deleteEnvVariable(hashId: string): Promise<void> {
  await client.delete(`/env-variables/${hashId}`);
}

// --- Heartbeats ---

export type HeartbeatStatus = "new" | "up" | "late" | "down";

export interface Heartbeat {
  hashId: string;
  name: string;
  status: HeartbeatStatus;
  periodSeconds: number;
  graceSeconds: number;
  lastPingAt: string | null;
  alertPolicy: "global" | "custom";
  alertConfig: { consecutiveFailures?: number; failingForMinutes?: number };
  alertChannelIds: string[];
  consecutiveFailures: number;
  createdAt: string;
  updatedAt: string;
}

export interface HeartbeatPing {
  id: number;
  hashId: string;
  pingedAt: string;
  method: string;
  sourceIp: string | null;
  fromStatus: string | null;
  toStatus: string | null;
}

export interface HeartbeatPingDetail {
  id: number;
  hashId: string;
  pingedAt: string;
  method: string;
  userAgent: string | null;
  sourceIp: string | null;
  headers: Record<string, string>;
  fromStatus: string | null;
  toStatus: string | null;
}

export interface HeartbeatStateChange {
  id: number;
  fromStatus: string;
  toStatus: string;
  changedAt: string;
}

export interface CreateHeartbeatRequest {
  hashId?: string;
  name: string;
  periodSeconds: number;
  graceSeconds: number;
  alertPolicy?: string;
  alertConfig?: { consecutiveFailures?: number; failingForMinutes?: number };
  alertChannelIds?: string[];
}

export async function listHeartbeats(): Promise<Heartbeat[]> {
  const { data } = await client.get<Heartbeat[]>("/heartbeats");
  return data;
}

export async function createHeartbeat(payload: CreateHeartbeatRequest): Promise<Heartbeat> {
  const { data } = await client.post<Heartbeat>("/heartbeats", payload);
  return data;
}

export async function getHeartbeat(hashId: string): Promise<Heartbeat> {
  const { data } = await client.get<Heartbeat>(`/heartbeats/${hashId}`);
  return data;
}

export async function updateHeartbeat(hashId: string, payload: CreateHeartbeatRequest): Promise<Heartbeat> {
  const { data } = await client.put<Heartbeat>(`/heartbeats/${hashId}`, payload);
  return data;
}

export async function deleteHeartbeat(hashId: string): Promise<void> {
  await client.delete(`/heartbeats/${hashId}`);
}

export async function getHeartbeatPings(hashId: string, start: string, end: string): Promise<HeartbeatPing[]> {
  const { data } = await client.get<HeartbeatPing[]>(`/heartbeats/${hashId}/pings`, {
    params: { start, end },
  });
  return data;
}

export async function getHeartbeatPingDetail(hashId: string, pingHashId: string): Promise<HeartbeatPingDetail> {
  const { data } = await client.get<HeartbeatPingDetail>(`/heartbeats/${hashId}/pings/${pingHashId}`);
  return data;
}

export async function getHeartbeatStateChanges(hashId: string, start: string, end: string): Promise<HeartbeatStateChange[]> {
  const { data } = await client.get<HeartbeatStateChange[]>(`/heartbeats/${hashId}/state-changes`, {
    params: { start, end },
  });
  return data;
}
