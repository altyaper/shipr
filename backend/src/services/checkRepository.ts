import crypto from "crypto";
import pool from "../config/database";
import type { Check, CheckRun } from "../types/check";

function generateHashId(): string {
  return crypto.randomBytes(16).toString("base64url");
}

function rowToCheck(row: Record<string, unknown>): Check {
  return {
    id: row.id as number,
    hashId: row.hash_id as string,
    name: row.name as string,
    scriptContent: row.script_content as string,
    environment: row.environment as string,
    userId: row.user_id as string,
    previousRunStatus: (row.previous_run_status as string) || null,
    scheduleInterval: row.schedule_interval != null ? (row.schedule_interval as number) : null,
    lastScheduledAt: row.last_scheduled_at ? (row.last_scheduled_at as Date) : null,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

export async function createCheck(
  name: string,
  scriptContent: string,
  environment: string,
  scheduleInterval?: number | null,
): Promise<Check> {
  const hashId = generateHashId();
  const userId = "anonymous";

  const result = await pool.query(
    `INSERT INTO checks (hash_id, name, script_content, environment, user_id, schedule_interval)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [hashId, name, scriptContent, environment, userId, scheduleInterval === undefined ? 5 : scheduleInterval],
  );

  return rowToCheck(result.rows[0]);
}

export async function getCheckByHashId(hashId: string): Promise<Check | null> {
  const result = await pool.query(
    `SELECT * FROM checks WHERE hash_id = $1`,
    [hashId],
  );

  if (result.rows.length === 0) return null;
  return rowToCheck(result.rows[0]);
}

export async function getAllChecks(): Promise<Check[]> {
  const result = await pool.query(
    `SELECT * FROM checks ORDER BY updated_at DESC`,
  );
  return result.rows.map(rowToCheck);
}

export async function updateCheck(
  hashId: string,
  name: string,
  scriptContent: string,
  environment: string,
  scheduleInterval?: number | null,
): Promise<Check | null> {
  const result = await pool.query(
    `UPDATE checks SET name = $1, script_content = $2, environment = $3, schedule_interval = $4, updated_at = NOW()
     WHERE hash_id = $5
     RETURNING *`,
    [name, scriptContent, environment, scheduleInterval ?? null, hashId],
  );

  if (result.rows.length === 0) return null;
  return rowToCheck(result.rows[0]);
}

export async function updateRunStatus(hashId: string, status: string): Promise<void> {
  await pool.query(
    `UPDATE checks SET previous_run_status = $1 WHERE hash_id = $2`,
    [status, hashId],
  );
}

export async function getChecksDueForInterval(intervalMinutes: number): Promise<Check[]> {
  const result = await pool.query(
    `SELECT * FROM checks
     WHERE schedule_interval = $1
       AND (last_scheduled_at IS NULL OR last_scheduled_at < NOW() - INTERVAL '1 minute' * $1)`,
    [intervalMinutes],
  );
  return result.rows.map(rowToCheck);
}

export async function recordCheckRun(
  checkHashId: string,
  status: string,
  durationMs: number | null,
): Promise<void> {
  await pool.query(
    `INSERT INTO check_runs (check_hash_id, status, duration_ms) VALUES ($1, $2, $3)`,
    [checkHashId, status, durationMs],
  );
}

export async function getRecentRunsByCheckIds(
  hashIds: string[],
  limit = 20,
): Promise<Map<string, CheckRun[]>> {
  const result = new Map<string, CheckRun[]>();
  if (hashIds.length === 0) return result;

  const rows = await pool.query(
    `SELECT cr.*
     FROM unnest($1::text[]) AS cid(hash_id)
     CROSS JOIN LATERAL (
       SELECT id, check_hash_id, status, duration_ms, created_at
       FROM check_runs
       WHERE check_hash_id = cid.hash_id
       ORDER BY created_at DESC
       LIMIT $2
     ) cr
     ORDER BY cr.check_hash_id, cr.created_at ASC`,
    [hashIds, limit],
  );

  for (const row of rows.rows) {
    const hashId = row.check_hash_id as string;
    if (!result.has(hashId)) {
      result.set(hashId, []);
    }
    result.get(hashId)!.push({
      id: row.id as number,
      checkHashId: hashId,
      status: row.status as string,
      durationMs: row.duration_ms != null ? (row.duration_ms as number) : null,
      createdAt: row.created_at as Date,
    });
  }

  return result;
}

export async function markChecksScheduled(hashIds: string[]): Promise<void> {
  if (hashIds.length === 0) return;
  await pool.query(
    `UPDATE checks SET last_scheduled_at = NOW() WHERE hash_id = ANY($1)`,
    [hashIds],
  );
}
