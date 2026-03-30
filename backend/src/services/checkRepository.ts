import { v4 as uuidv4 } from "uuid";
import { Op, QueryTypes } from "sequelize";
import sequelize from "../config/database";
import { Check as CheckModel, CheckRun as CheckRunModel, Tag as TagModel, TestErrorGroup as TestErrorGroupModel, CheckGroup as CheckGroupModel } from "../models";
import type { Check, CheckRun, AlertPolicy, CheckAlertConfig, DegradationThresholds, DegradationEvent } from "../types/check";
import type { PlaywrightTestReport, ConsoleEntry, NetworkEntry, NavigationEntry } from "../types/job";
import { normalizeStatus } from "./degradationAnalyzer";
import {
  normalizeErrorMessage,
  findBestMatch,
  type ErrorGroupCandidate,
} from "../utils/errorNormalizer";

function generateHashId(): string {
  return uuidv4();
}

const TAG_INCLUDE = { model: TagModel, as: "tags" as const, through: { attributes: [] } };

function modelToCheck(m: CheckModel): Check {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tags: string[] = (m as any).tags?.map((t: TagModel) => t.name) ?? [];
  return {
    id: m.id,
    hashId: m.hashId,
    name: m.name,
    scriptContent: m.scriptContent,
    environment: m.environment,
    userId: m.userId,
    previousRunStatus: m.previousRunStatus ? normalizeStatus(m.previousRunStatus) : null,
    scheduleInterval: m.scheduleInterval != null ? m.scheduleInterval : null,
    alertPolicy: (m.alertPolicy as AlertPolicy) ?? "global",
    alertConfig: m.alertConfig ?? null,
    alertChannelIds: m.alertChannelIds ?? [],
    degradationThresholds: m.degradationThresholds ?? null,
    suite: m.suite ?? null,
    command: m.command ?? null,
    executionMode: m.executionMode ?? "script",
    isActive: m.isActive ?? true,
    groupId: m.groupId ?? null,
    tags,
    lastScheduledAt: m.lastScheduledAt ? m.lastScheduledAt : null,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

async function syncCheckTags(checkId: number, tagNames: string[]): Promise<void> {
  const normalized = Array.from(
    new Set(tagNames.map((n) => n.trim().toLowerCase()).filter((n) => n.length > 0)),
  );

  const tagInstances = await Promise.all(
    normalized.map((name) =>
      TagModel.findOrCreate({ where: { name }, defaults: { name } }).then(([tag]) => tag),
    ),
  );

  const check = await CheckModel.findByPk(checkId);
  if (check) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (check as any).setTags(tagInstances);
  }
}

export async function createCheck(
  name: string,
  scriptContent: string,
  environment: string,
  scheduleInterval?: number | null,
  alertPolicy?: AlertPolicy,
  alertConfig?: CheckAlertConfig | null,
  tags?: string[],
  alertChannelIds?: string[],
  degradationThresholds?: DegradationThresholds | null,
  userId?: number,
  suite?: string | null,
  executionMode?: string,
  command?: string | null,
): Promise<Check> {
  const hashId = generateHashId();

  const instance = await CheckModel.create({
    hashId,
    name,
    scriptContent,
    environment,
    userId: userId ?? null,
    scheduleInterval: scheduleInterval === undefined ? 5 : scheduleInterval,
    alertPolicy: alertPolicy ?? "global",
    alertConfig: alertPolicy === "custom" ? (alertConfig ?? null) : null,
    alertChannelIds: alertChannelIds && alertChannelIds.length > 0 ? alertChannelIds : null,
    degradationThresholds: degradationThresholds ?? null,
    suite: suite ?? null,
    command: command ?? null,
    executionMode: executionMode ?? "script",
  });

  if (tags && tags.length > 0) {
    await syncCheckTags(instance.id, tags);
  }

  const reloaded = await CheckModel.findByPk(instance.id, { include: [TAG_INCLUDE] });
  return modelToCheck(reloaded!);
}

export async function getCheckByHashId(hashId: string, userId?: number): Promise<Check | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await CheckModel.findOne({ where, include: [TAG_INCLUDE] });
  if (!instance) return null;
  return modelToCheck(instance);
}

export async function getAllChecks(userId?: number): Promise<Check[]> {
  const where: Record<string, any> = {};
  if (userId !== undefined) where.userId = userId;
  const instances = await CheckModel.findAll({
    where,
    order: [["created_at", "DESC"]],
    include: [TAG_INCLUDE],
  });
  return instances.map(modelToCheck);
}

export async function updateCheck(
  hashId: string,
  name: string,
  scriptContent: string,
  environment: string,
  scheduleInterval?: number | null,
  alertPolicy?: AlertPolicy,
  alertConfig?: CheckAlertConfig | null,
  tags?: string[],
  alertChannelIds?: string[],
  degradationThresholds?: DegradationThresholds | null,
  userId?: number,
  suite?: string | null,
  executionMode?: string,
  command?: string | null,
): Promise<Check | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await CheckModel.findOne({ where });
  if (!instance) return null;

  instance.name = name;
  instance.scriptContent = scriptContent;
  instance.environment = environment;
  instance.scheduleInterval = scheduleInterval ?? null;
  instance.alertPolicy = alertPolicy ?? "global";
  instance.alertConfig = alertPolicy === "custom" ? (alertConfig ?? null) : null;
  instance.alertChannelIds = alertChannelIds && alertChannelIds.length > 0 ? alertChannelIds : null;
  instance.degradationThresholds = degradationThresholds ?? null;
  instance.suite = suite ?? null;
  instance.command = command ?? null;
  instance.executionMode = executionMode ?? "script";
  await instance.save();

  await syncCheckTags(instance.id, tags ?? []);

  const reloaded = await CheckModel.findByPk(instance.id, { include: [TAG_INCLUDE] });
  return modelToCheck(reloaded!);
}

export async function updateCheckAlertChannels(
  hashId: string,
  alertChannelIds: string[],
  userId?: number,
): Promise<Check | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await CheckModel.findOne({ where, include: [TAG_INCLUDE] });
  if (!instance) return null;

  instance.alertChannelIds = alertChannelIds.length > 0 ? alertChannelIds : null;
  await instance.save();

  return modelToCheck(instance);
}

export async function bulkUpdateAlertChannel(
  checkHashIds: string[],
  channelId: string,
  action: "add" | "remove",
  userId?: number,
): Promise<void> {
  if (checkHashIds.length === 0) return;

  const where: Record<string, any> = { hashId: { [Op.in]: checkHashIds } };
  if (userId !== undefined) where.userId = userId;
  const instances = await CheckModel.findAll({ where });

  await Promise.all(
    instances.map((instance) => {
      const current: string[] = instance.alertChannelIds ?? [];
      if (action === "add") {
        if (!current.includes(channelId)) {
          instance.alertChannelIds = [...current, channelId];
        }
      } else {
        instance.alertChannelIds = current.filter((id) => id !== channelId);
        if (instance.alertChannelIds.length === 0) {
          instance.alertChannelIds = null;
        }
      }
      return instance.save();
    }),
  );
}

export async function deleteCheck(hashId: string, userId?: number): Promise<boolean> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await CheckModel.findOne({ where });
  if (!instance) return false;
  await CheckRunModel.destroy({ where: { checkHashId: hashId } });
  await instance.destroy();
  return true;
}

export async function updateRunStatus(hashId: string, status: string): Promise<void> {
  await CheckModel.update(
    { previousRunStatus: status },
    { where: { hashId } },
  );
}

export async function getChecksDueForInterval(intervalMinutes: number): Promise<Check[]> {
  const instances = await CheckModel.findAll({
    where: {
      scheduleInterval: intervalMinutes,
      isActive: true,
      [Op.or]: [
        { lastScheduledAt: null },
        {
          lastScheduledAt: {
            [Op.lt]: sequelize.literal(`NOW() - INTERVAL '1 minute' * ${Number(intervalMinutes)}`),
          },
        },
      ],
    },
  });
  return instances.map(modelToCheck);
}

/** Strip \u0000 null bytes that PostgreSQL JSONB cannot store. */
function sanitizeJsonb<T>(data: T): T {
  if (data == null) return data;
  return JSON.parse(JSON.stringify(data).replace(/\\u0000/g, ""));
}

export async function recordCheckRun(
  checkHashId: string,
  status: string,
  durationMs: number | null,
  logs?: string,
  report?: PlaywrightTestReport,
  consoleLogs?: ConsoleEntry[],
  networkLogs?: NetworkEntry[],
  navigations?: NavigationEntry[],
  degradationReasons?: DegradationEvent[],
  retryCount?: number,
): Promise<void> {
  const hashId = generateHashId();
  await CheckRunModel.create({
    hashId,
    checkHashId,
    status,
    durationMs,
    logs: logs?.replace(/\u0000/g, ""),
    report: sanitizeJsonb(report),
    consoleLogs: sanitizeJsonb(consoleLogs),
    networkLogs: sanitizeJsonb(networkLogs),
    navigations: sanitizeJsonb(navigations),
    degradationReasons: sanitizeJsonb(degradationReasons) ?? null,
    retryCount: retryCount ?? 0,
  });

  if (report) {
    await upsertTestErrors(checkHashId, report, new Date());
  }
}

export type ErrorCategory = "locator" | "assertion" | "syntax" | "timeout" | "other";

const LOCATOR_PATTERNS = [
  /locator\.\w+:/i,
  /page\.\w+:/i,
  /frame\.\w+:/i,
  /waitForSelector/i,
  /strict mode violation/i,
  /resolved to \d+ elements/i,
  /waiting for locator/i,
  /waiting for selector/i,
];

const ASSERTION_PATTERNS = [
  /expect\(/i,
  /toBeVisible/i,
  /toBeHidden/i,
  /toHaveText/i,
  /toHaveValue/i,
  /toHaveAttribute/i,
  /toHaveClass/i,
  /toHaveCSS/i,
  /toHaveCount/i,
  /toContainText/i,
  /toBeChecked/i,
  /toBeDisabled/i,
  /toBeEnabled/i,
  /toBeEditable/i,
  /toBeEmpty/i,
  /toBeFocused/i,
  /toBeAttached/i,
  /toBe\(/i,
  /toEqual\(/i,
  /toContain\(/i,
  /toMatch\(/i,
  /AssertionError/i,
];

const SYNTAX_PATTERNS = [
  /SyntaxError/i,
  /ReferenceError/i,
  /TypeError/i,
  /RangeError/i,
  /URIError/i,
  /EvalError/i,
  /is not defined/i,
  /is not a function/i,
  /Cannot read propert/i,
  /Unexpected token/i,
  /Unexpected identifier/i,
];

const TIMEOUT_PATTERNS = [
  /Timeout \d+ms exceeded/i,
  /Test timeout of \d+ms exceeded/i,
  /Navigation timeout/i,
  /exceeded the timeout/i,
];

export function classifyError(message: string): ErrorCategory {
  if (ASSERTION_PATTERNS.some((p) => p.test(message))) return "assertion";
  if (LOCATOR_PATTERNS.some((p) => p.test(message))) return "locator";
  if (SYNTAX_PATTERNS.some((p) => p.test(message))) return "syntax";
  if (TIMEOUT_PATTERNS.some((p) => p.test(message))) return "timeout";
  return "other";
}

async function upsertTestErrors(
  checkHashId: string,
  report: PlaywrightTestReport,
  createdAt: Date,
): Promise<void> {
  const messages = new Set<string>();

  for (const suite of report.suites ?? []) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        for (const result of test.results ?? []) {
          if (result.error?.message) {
            messages.add(result.error.message);
          }
        }
      }
    }
  }

  if (messages.size === 0) return;

  const ts = createdAt.toISOString();

  // Fetch existing groups for this check to use as fuzzy-match candidates
  const existingRows = await sequelize.query<{
    hash_id: string;
    message: string;
  }>(
    `SELECT hash_id, message FROM test_error_groups
     WHERE check_hash_id = :checkHashId`,
    { replacements: { checkHashId }, type: QueryTypes.SELECT },
  );

  const candidates: ErrorGroupCandidate[] = existingRows.map((r) => ({
    hashId: r.hash_id,
    message: r.message,
    normalizedMessage: normalizeErrorMessage(r.message),
  }));

  for (const message of messages) {
    const errorCategory = classifyError(message);
    const normalizedMessage = normalizeErrorMessage(message);
    const match = findBestMatch(normalizedMessage, candidates, 0.8);

    if (match) {
      // Update existing group (bump count, refresh last_seen, reactivate if archived)
      await sequelize.query(
        `UPDATE test_error_groups
         SET last_seen = :ts,
             event_count = event_count + 1,
             error_category = :errorCategory,
             status = 'active',
             updated_at = NOW()
         WHERE hash_id = :groupHashId`,
        {
          replacements: { ts, errorCategory, groupHashId: match.hashId },
          type: QueryTypes.UPDATE,
        },
      );
    } else {
      // Insert new group
      const hashId = generateHashId();
      await sequelize.query(
        `INSERT INTO test_error_groups (hash_id, check_hash_id, message, first_seen, last_seen, event_count, error_category, status, created_at, updated_at)
         VALUES (:hashId, :checkHashId, :message, :ts, :ts, 1, :errorCategory, 'active', NOW(), NOW())
         ON CONFLICT (check_hash_id, md5(message))
         DO UPDATE SET last_seen = :ts,
                       event_count = test_error_groups.event_count + 1,
                       error_category = :errorCategory,
                       status = 'active',
                       updated_at = NOW()`,
        {
          replacements: { hashId, checkHashId, message, ts, errorCategory },
          type: QueryTypes.INSERT,
        },
      );

      // Add the new group to candidates so subsequent messages in this
      // batch can match against it
      candidates.push({ hashId, message, normalizedMessage });
    }
  }
}

export async function getCheckRunById(runId: number): Promise<CheckRun | null> {
  const instance = await CheckRunModel.findOne({ where: { id: runId } });
  if (!instance) return null;
  return {
    id: instance.id,
    hashId: instance.hashId,
    checkHashId: instance.checkHashId,
    status: normalizeStatus(instance.status),
    durationMs: instance.durationMs,
    logs: instance.logs ?? undefined,
    report: instance.report ?? undefined,
    consoleLogs: instance.consoleLogs ?? undefined,
    networkLogs: instance.networkLogs ?? undefined,
    navigations: instance.navigations ?? undefined,
    degradationReasons: instance.degradationReasons ?? undefined,
    createdAt: instance.createdAt,
  };
}

export async function getRecentRunsByCheckIds(
  hashIds: string[],
  limit = 20,
): Promise<Map<string, CheckRun[]>> {
  const result = new Map<string, CheckRun[]>();
  if (hashIds.length === 0) return result;

  const rows = await sequelize.query<{
    id: number;
    hash_id: string;
    check_hash_id: string;
    status: string;
    duration_ms: number | null;
    created_at: Date;
  }>(
    `SELECT cr.*
     FROM unnest(ARRAY[:hashIds]::text[]) AS cid(hash_id)
     CROSS JOIN LATERAL (
       SELECT id, hash_id, check_hash_id, status, duration_ms, created_at
       FROM check_runs
       WHERE check_hash_id = cid.hash_id
       ORDER BY created_at DESC
       LIMIT :limit
     ) cr
     ORDER BY cr.check_hash_id, cr.created_at ASC`,
    {
      replacements: { hashIds, limit },
      type: QueryTypes.SELECT,
    },
  );

  for (const row of rows) {
    const checkHashId = row.check_hash_id;
    if (!result.has(checkHashId)) {
      result.set(checkHashId, []);
    }
    result.get(checkHashId)!.push({
      id: row.id,
      hashId: row.hash_id,
      checkHashId,
      status: normalizeStatus(row.status),
      durationMs: row.duration_ms != null ? row.duration_ms : null,
      createdAt: row.created_at,
    });
  }

  return result;
}

export async function markChecksScheduled(hashIds: string[]): Promise<void> {
  if (hashIds.length === 0) return;
  await CheckModel.update(
    { lastScheduledAt: new Date() },
    { where: { hashId: { [Op.in]: hashIds } } },
  );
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
  createdAt: Date;
}

export async function getEvents(limit = 100, offset = 0, userId?: number): Promise<CheckEvent[]> {
  const userFilter = userId !== undefined ? "AND c.user_id = :userId" : "";
  const rows = await sequelize.query<{
    id: number;
    hash_id: string;
    check_hash_id: string;
    check_name: string;
    check_environment: string;
    status: string;
    duration_ms: number | null;
    logs: string | null;
    retry_count: number;
    created_at: Date;
  }>(
    `SELECT cr.id,
            cr.hash_id,
            cr.check_hash_id,
            c.name  AS check_name,
            c.environment AS check_environment,
            cr.status,
            cr.duration_ms,
            cr.logs,
            cr.retry_count,
            cr.created_at
     FROM check_runs cr
     JOIN checks c ON c.hash_id = cr.check_hash_id
     WHERE 1=1 ${userFilter}
     ORDER BY cr.created_at DESC
     LIMIT :limit OFFSET :offset`,
    { replacements: { limit, offset, userId }, type: QueryTypes.SELECT },
  );

  return rows.map((r) => ({
    id: r.id,
    hashId: r.hash_id,
    checkHashId: r.check_hash_id,
    checkName: r.check_name,
    checkEnvironment: r.check_environment,
    status: normalizeStatus(r.status),
    durationMs: r.duration_ms,
    logs: r.logs,
    report: null,
    consoleLogs: null,
    networkLogs: null,
    navigations: null,
    degradationReasons: null,
    retryCount: r.retry_count ?? 0,
    createdAt: r.created_at,
  }));
}

export async function getEventByHashId(hashId: string, userId?: number): Promise<CheckEvent | null> {
  const userFilter = userId !== undefined ? "AND c.user_id = :userId" : "";
  const rows = await sequelize.query<{
    id: number;
    hash_id: string;
    check_hash_id: string;
    check_name: string;
    check_environment: string;
    status: string;
    duration_ms: number | null;
    logs: string | null;
    report: PlaywrightTestReport | null;
    console_logs: ConsoleEntry[] | null;
    network_logs: NetworkEntry[] | null;
    navigations: NavigationEntry[] | null;
    degradation_reasons: DegradationEvent[] | null;
    retry_count: number;
    created_at: Date;
  }>(
    `SELECT cr.id,
            cr.hash_id,
            cr.check_hash_id,
            c.name  AS check_name,
            c.environment AS check_environment,
            cr.status,
            cr.duration_ms,
            cr.logs,
            cr.report,
            cr.console_logs,
            cr.network_logs,
            cr.navigations,
            cr.degradation_reasons,
            cr.retry_count,
            cr.created_at
     FROM check_runs cr
     JOIN checks c ON c.hash_id = cr.check_hash_id
     WHERE cr.hash_id = :hashId ${userFilter}
     LIMIT 1`,
    { replacements: { hashId, userId }, type: QueryTypes.SELECT },
  );

  if (rows.length === 0) return null;

  const r = rows[0];
  return {
    id: r.id,
    hashId: r.hash_id,
    checkHashId: r.check_hash_id,
    checkName: r.check_name,
    checkEnvironment: r.check_environment,
    status: normalizeStatus(r.status),
    durationMs: r.duration_ms,
    logs: r.logs,
    report: r.report,
    consoleLogs: r.console_logs,
    networkLogs: r.network_logs,
    navigations: r.navigations,
    degradationReasons: r.degradation_reasons,
    retryCount: r.retry_count ?? 0,
    createdAt: r.created_at,
  };
}

export interface CheckRunSummary {
  hashId: string;
  status: string;
  createdAt: Date;
  durationMs: number | null;
  retryCount: number;
}

export async function getCheckRuns(
  checkHashId: string,
  since: Date,
  until?: Date,
): Promise<CheckRunSummary[]> {
  const query = until
    ? `SELECT hash_id, status, created_at, duration_ms, retry_count
       FROM check_runs
       WHERE check_hash_id = :checkHashId
         AND created_at >= :since
         AND created_at <= :until
       ORDER BY created_at ASC`
    : `SELECT hash_id, status, created_at, duration_ms, retry_count
       FROM check_runs
       WHERE check_hash_id = :checkHashId
         AND created_at >= :since
       ORDER BY created_at ASC`;

  const replacements: Record<string, string> = {
    checkHashId,
    since: since.toISOString(),
  };
  if (until) replacements.until = until.toISOString();

  const rows = await sequelize.query<{
    hash_id: string;
    status: string;
    created_at: Date;
    duration_ms: number | null;
    retry_count: number;
  }>(query, { replacements, type: QueryTypes.SELECT });

  return rows.map((r) => ({
    hashId: r.hash_id,
    status: normalizeStatus(r.status),
    createdAt: r.created_at,
    durationMs: r.duration_ms,
    retryCount: r.retry_count ?? 0,
  }));
}

export interface LoadingMetricsRow {
  hashId: string;
  createdAt: Date;
  ttfbMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}

export async function getCheckLoadingMetrics(
  checkHashId: string,
  since: Date,
  until?: Date,
): Promise<LoadingMetricsRow[]> {
  const query = until
    ? `SELECT hash_id, created_at,
              (navigations->0->>'requestMs')::float AS ttfb_ms,
              (navigations->0->>'fcpMs')::float AS fcp_ms,
              (navigations->0->>'lcpMs')::float AS lcp_ms,
              (navigations->0->>'domContentLoadedMs')::float AS dom_content_loaded_ms,
              (navigations->0->>'loadedMs')::float AS loaded_ms
       FROM check_runs
       WHERE check_hash_id = :checkHashId
         AND created_at >= :since
         AND created_at <= :until
         AND navigations IS NOT NULL
         AND jsonb_array_length(navigations) > 0
       ORDER BY created_at ASC`
    : `SELECT hash_id, created_at,
              (navigations->0->>'requestMs')::float AS ttfb_ms,
              (navigations->0->>'fcpMs')::float AS fcp_ms,
              (navigations->0->>'lcpMs')::float AS lcp_ms,
              (navigations->0->>'domContentLoadedMs')::float AS dom_content_loaded_ms,
              (navigations->0->>'loadedMs')::float AS loaded_ms
       FROM check_runs
       WHERE check_hash_id = :checkHashId
         AND created_at >= :since
         AND navigations IS NOT NULL
         AND jsonb_array_length(navigations) > 0
       ORDER BY created_at ASC`;

  const replacements: Record<string, string> = {
    checkHashId,
    since: since.toISOString(),
  };
  if (until) replacements.until = until.toISOString();

  const rows = await sequelize.query<{
    hash_id: string;
    created_at: Date;
    ttfb_ms: number | null;
    fcp_ms: number | null;
    lcp_ms: number | null;
    dom_content_loaded_ms: number | null;
    loaded_ms: number | null;
  }>(query, { replacements, type: QueryTypes.SELECT });

  return rows.map((r) => ({
    hashId: r.hash_id,
    createdAt: r.created_at,
    ttfbMs: r.ttfb_ms,
    fcpMs: r.fcp_ms,
    lcpMs: r.lcp_ms,
    domContentLoadedMs: r.dom_content_loaded_ms,
    loadedMs: r.loaded_ms,
  }));
}

export interface ErrorCountsRow {
  hashId: string;
  createdAt: Date;
  consoleErrors: number;
  networkErrors: number;
  scriptErrors: number;
  documentErrors: number;
}

export async function getCheckErrorCounts(
  checkHashId: string,
  since: Date,
  until?: Date,
): Promise<ErrorCountsRow[]> {
  const query = `
    SELECT
      hash_id,
      created_at,
      COALESCE((
        SELECT count(*)::int FROM jsonb_array_elements(console_logs) elem
        WHERE elem->>'level' = 'error'
      ), 0) AS console_errors,
      COALESCE((
        SELECT count(*)::int FROM jsonb_array_elements(network_logs) elem
        WHERE ((elem->>'status')::int = 0 OR (elem->>'status')::int >= 400)
          AND elem->>'resourceType' NOT IN ('script', 'document')
      ), 0) AS network_errors,
      COALESCE((
        SELECT count(*)::int FROM jsonb_array_elements(network_logs) elem
        WHERE elem->>'resourceType' = 'script'
          AND ((elem->>'status')::int = 0 OR (elem->>'status')::int >= 400)
      ), 0) AS script_errors,
      COALESCE((
        SELECT count(*)::int FROM jsonb_array_elements(network_logs) elem
        WHERE elem->>'resourceType' = 'document'
          AND ((elem->>'status')::int = 0 OR (elem->>'status')::int >= 400)
      ), 0) AS document_errors
    FROM check_runs
    WHERE check_hash_id = :checkHashId
      AND created_at >= :since
      ${until ? "AND created_at <= :until" : ""}
      AND (console_logs IS NOT NULL OR network_logs IS NOT NULL)
    ORDER BY created_at ASC`;

  const replacements: Record<string, string> = {
    checkHashId,
    since: since.toISOString(),
  };
  if (until) replacements.until = until.toISOString();

  const rows = await sequelize.query<{
    hash_id: string;
    created_at: Date;
    console_errors: number;
    network_errors: number;
    script_errors: number;
    document_errors: number;
  }>(query, { replacements, type: QueryTypes.SELECT });

  return rows.map((r) => ({
    hashId: r.hash_id,
    createdAt: r.created_at,
    consoleErrors: r.console_errors,
    networkErrors: r.network_errors,
    scriptErrors: r.script_errors,
    documentErrors: r.document_errors,
  }));
}

export interface TestErrorGroupRow {
  message: string;
  count: number;
  firstSeen: Date;
  lastSeen: Date;
  testNames: string[];
}

export async function getCheckTestErrorGroups(
  checkHashId: string,
  since: Date,
  until?: Date,
): Promise<TestErrorGroupRow[]> {
  const query = `
    SELECT
      extracted.error_msg AS message,
      COUNT(*)::int AS count,
      MIN(cr.created_at) AS first_seen,
      MAX(cr.created_at) AS last_seen,
      array_agg(DISTINCT extracted.test_title) AS test_names
    FROM check_runs cr,
      jsonb_array_elements(cr.report->'suites') AS suite,
      jsonb_array_elements(suite->'specs') AS spec,
      jsonb_array_elements(spec->'tests') AS t,
      jsonb_array_elements(t->'results') AS r
    CROSS JOIN LATERAL (
      SELECT
        (r->'error'->>'message') AS error_msg,
        (spec->>'title') AS test_title
    ) extracted
    WHERE cr.check_hash_id = :checkHashId
      AND cr.created_at >= :since
      ${until ? "AND cr.created_at <= :until" : ""}
      AND cr.report IS NOT NULL
      AND extracted.error_msg IS NOT NULL
    GROUP BY extracted.error_msg
    ORDER BY count DESC
    LIMIT 50`;

  const replacements: Record<string, string> = {
    checkHashId,
    since: since.toISOString(),
  };
  if (until) replacements.until = until.toISOString();

  const rows = await sequelize.query<{
    message: string;
    count: number;
    first_seen: Date;
    last_seen: Date;
    test_names: string[];
  }>(query, { replacements, type: QueryTypes.SELECT });

  return rows.map((r) => ({
    message: r.message,
    count: r.count,
    firstSeen: r.first_seen,
    lastSeen: r.last_seen,
    testNames: r.test_names,
  }));
}

export interface TestErrorGroupRecord {
  hashId: string;
  checkHashId: string;
  message: string;
  firstSeen: Date;
  lastSeen: Date;
  eventCount: number;
  errorCategory: ErrorCategory;
  status: string;
}

export async function getTestErrorGroupsByCheck(
  checkHashId: string,
): Promise<TestErrorGroupRecord[]> {
  const rows = await sequelize.query<{
    hash_id: string;
    check_hash_id: string;
    message: string;
    first_seen: Date;
    last_seen: Date;
    event_count: number;
    error_category: ErrorCategory;
    status: string;
  }>(
    `SELECT hash_id, check_hash_id, message, first_seen, last_seen, event_count, error_category, status
     FROM test_error_groups
     WHERE check_hash_id = :checkHashId
       AND status = 'active'
     ORDER BY event_count DESC`,
    { replacements: { checkHashId }, type: QueryTypes.SELECT },
  );

  return rows.map((r) => ({
    hashId: r.hash_id,
    checkHashId: r.check_hash_id,
    message: r.message,
    firstSeen: r.first_seen,
    lastSeen: r.last_seen,
    eventCount: r.event_count,
    errorCategory: r.error_category,
    status: r.status,
  }));
}

export async function archiveTestErrorGroup(hashId: string): Promise<boolean> {
  const [, affected] = await sequelize.query(
    `UPDATE test_error_groups SET status = 'archived', updated_at = NOW() WHERE hash_id = :hashId`,
    { replacements: { hashId }, type: QueryTypes.UPDATE },
  );
  return (affected ?? 0) > 0;
}

export async function deleteTestErrorGroup(hashId: string): Promise<boolean> {
  const affected = await sequelize.query(
    `DELETE FROM test_error_groups WHERE hash_id = :hashId`,
    { replacements: { hashId }, type: QueryTypes.DELETE },
  );
  return true;
}

// --- Check Groups ---

export interface CheckGroupRecord {
  hashId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function getGroupIdToHashIdMap(userId: number): Promise<Map<number, string>> {
  const instances = await CheckGroupModel.findAll({ where: { userId }, attributes: ["id", "hashId"] });
  const map = new Map<number, string>();
  for (const g of instances) map.set(g.id, g.hashId);
  return map;
}

export async function createCheckGroup(name: string, userId: number): Promise<CheckGroupRecord> {
  const hashId = generateHashId();
  const instance = await CheckGroupModel.create({ hashId, name, userId });
  return { hashId: instance.hashId, name: instance.name, createdAt: instance.createdAt, updatedAt: instance.updatedAt };
}

export async function getAllCheckGroups(userId: number): Promise<CheckGroupRecord[]> {
  const instances = await CheckGroupModel.findAll({
    where: { userId },
    order: [["created_at", "ASC"]],
  });
  return instances.map((g) => ({
    hashId: g.hashId,
    name: g.name,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  }));
}

export async function deleteCheckGroup(hashId: string, userId: number): Promise<boolean> {
  const instance = await CheckGroupModel.findOne({ where: { hashId, userId } });
  if (!instance) return false;
  // Ungroup all checks in this group
  await CheckModel.update({ groupId: null }, { where: { groupId: instance.id } });
  await instance.destroy();
  return true;
}

export async function setCheckActive(hashId: string, isActive: boolean, userId?: number): Promise<boolean> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const [affectedCount] = await CheckModel.update({ isActive }, { where });
  return affectedCount > 0;
}

export async function moveCheckToGroup(checkHashId: string, groupHashId: string | null, userId: number): Promise<boolean> {
  const check = await CheckModel.findOne({ where: { hashId: checkHashId, userId } });
  if (!check) return false;

  if (groupHashId === null) {
    check.groupId = null;
    await check.save();
    return true;
  }

  const group = await CheckGroupModel.findOne({ where: { hashId: groupHashId, userId } });
  if (!group) return false;

  check.groupId = group.id;
  await check.save();
  return true;
}
