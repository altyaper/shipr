import crypto from "crypto";
import pool from "../config/database";
import type { Check } from "../types/check";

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
    [hashId, name, scriptContent, environment, userId, scheduleInterval ?? null],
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
