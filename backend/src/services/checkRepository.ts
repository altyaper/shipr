import crypto from "crypto";
import { Op, QueryTypes } from "sequelize";
import sequelize from "../config/database";
import { Check as CheckModel, CheckRun as CheckRunModel } from "../models";
import type { Check, CheckRun } from "../types/check";

function generateHashId(): string {
  return crypto.randomBytes(16).toString("base64url");
}

function modelToCheck(m: CheckModel): Check {
  return {
    id: m.id,
    hashId: m.hashId,
    name: m.name,
    scriptContent: m.scriptContent,
    environment: m.environment,
    userId: m.userId,
    previousRunStatus: m.previousRunStatus || null,
    scheduleInterval: m.scheduleInterval != null ? m.scheduleInterval : null,
    lastScheduledAt: m.lastScheduledAt ? m.lastScheduledAt : null,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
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

  const instance = await CheckModel.create({
    hashId,
    name,
    scriptContent,
    environment,
    userId,
    scheduleInterval: scheduleInterval === undefined ? 5 : scheduleInterval,
  });

  return modelToCheck(instance);
}

export async function getCheckByHashId(hashId: string): Promise<Check | null> {
  const instance = await CheckModel.findOne({ where: { hashId } });
  if (!instance) return null;
  return modelToCheck(instance);
}

export async function getAllChecks(): Promise<Check[]> {
  const instances = await CheckModel.findAll({
    order: [["updated_at", "DESC"]],
  });
  return instances.map(modelToCheck);
}

export async function updateCheck(
  hashId: string,
  name: string,
  scriptContent: string,
  environment: string,
  scheduleInterval?: number | null,
): Promise<Check | null> {
  const instance = await CheckModel.findOne({ where: { hashId } });
  if (!instance) return null;

  instance.name = name;
  instance.scriptContent = scriptContent;
  instance.environment = environment;
  instance.scheduleInterval = scheduleInterval ?? null;
  await instance.save();

  return modelToCheck(instance);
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

export async function recordCheckRun(
  checkHashId: string,
  status: string,
  durationMs: number | null,
): Promise<void> {
  await CheckRunModel.create({ checkHashId, status, durationMs });
}

export async function getRecentRunsByCheckIds(
  hashIds: string[],
  limit = 20,
): Promise<Map<string, CheckRun[]>> {
  const result = new Map<string, CheckRun[]>();
  if (hashIds.length === 0) return result;

  const rows = await sequelize.query<{
    id: number;
    check_hash_id: string;
    status: string;
    duration_ms: number | null;
    created_at: Date;
  }>(
    `SELECT cr.*
     FROM unnest(ARRAY[:hashIds]::text[]) AS cid(hash_id)
     CROSS JOIN LATERAL (
       SELECT id, check_hash_id, status, duration_ms, created_at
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
    const hashId = row.check_hash_id;
    if (!result.has(hashId)) {
      result.set(hashId, []);
    }
    result.get(hashId)!.push({
      id: row.id,
      checkHashId: hashId,
      status: row.status,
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
