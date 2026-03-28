import { v4 as uuidv4 } from "uuid";
import { Heartbeat as HeartbeatModel, HeartbeatPing as HeartbeatPingModel } from "../models";
import sequelize from "../config/database";
import { QueryTypes } from "sequelize";
import type {
  HeartbeatRecord,
  HeartbeatPingRecord,
  HeartbeatStateChangeRecord,
  HeartbeatStatus,
  PingRequestMeta,
} from "../types/heartbeat";

function modelToRecord(m: HeartbeatModel): HeartbeatRecord {
  return {
    id: m.id,
    hashId: m.hashId,
    name: m.name,
    status: m.status as HeartbeatStatus,
    periodSeconds: m.periodSeconds,
    graceSeconds: m.graceSeconds,
    lastPingAt: m.lastPingAt,
    alertPolicy: m.alertPolicy,
    alertConfig: m.alertConfig,
    alertChannelIds: m.alertChannelIds,
    consecutiveFailures: m.consecutiveFailures,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export async function createHeartbeat(data: {
  hashId?: string;
  name: string;
  periodSeconds: number;
  graceSeconds: number;
  alertPolicy?: string;
  alertConfig?: Record<string, any>;
  alertChannelIds?: string[];
  userId?: number;
}): Promise<HeartbeatRecord> {
  const hashId = data.hashId || uuidv4();
  const instance = await HeartbeatModel.create({
    hashId,
    name: data.name,
    periodSeconds: data.periodSeconds,
    graceSeconds: data.graceSeconds,
    alertPolicy: data.alertPolicy ?? "global",
    alertConfig: data.alertConfig ?? {},
    alertChannelIds: data.alertChannelIds ?? [],
    userId: data.userId ?? null,
  });
  return modelToRecord(instance);
}

export async function getAllHeartbeats(userId?: number): Promise<HeartbeatRecord[]> {
  const where: Record<string, any> = {};
  if (userId !== undefined) where.userId = userId;
  const instances = await HeartbeatModel.findAll({
    where,
    order: [["created_at", "DESC"]],
  });
  return instances.map(modelToRecord);
}

export async function getHeartbeatByHashId(hashId: string, userId?: number): Promise<HeartbeatRecord | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await HeartbeatModel.findOne({ where });
  if (!instance) return null;
  return modelToRecord(instance);
}

export async function updateHeartbeat(
  hashId: string,
  data: {
    name?: string;
    periodSeconds?: number;
    graceSeconds?: number;
    alertPolicy?: string;
    alertConfig?: Record<string, any>;
    alertChannelIds?: string[];
  },
  userId?: number,
): Promise<HeartbeatRecord | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await HeartbeatModel.findOne({ where });
  if (!instance) return null;

  if (data.name !== undefined) instance.name = data.name;
  if (data.periodSeconds !== undefined) instance.periodSeconds = data.periodSeconds;
  if (data.graceSeconds !== undefined) instance.graceSeconds = data.graceSeconds;
  if (data.alertPolicy !== undefined) instance.alertPolicy = data.alertPolicy;
  if (data.alertConfig !== undefined) instance.alertConfig = data.alertConfig;
  if (data.alertChannelIds !== undefined) instance.alertChannelIds = data.alertChannelIds;
  await instance.save();

  return modelToRecord(instance);
}

export async function deleteHeartbeat(hashId: string, userId?: number): Promise<boolean> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await HeartbeatModel.findOne({ where });
  if (!instance) return false;
  await instance.destroy();
  return true;
}

export async function recordPing(hashId: string, meta?: PingRequestMeta): Promise<HeartbeatRecord | null> {
  const instance = await HeartbeatModel.findOne({ where: { hashId } });
  if (!instance) return null;

  const now = new Date();
  const previousStatus = instance.status;
  let newStatus = previousStatus;

  instance.lastPingAt = now;

  // Transition to 'up' if currently new, late, or down
  if (previousStatus === "new" || previousStatus === "late" || previousStatus === "down") {
    instance.status = "up";
    instance.consecutiveFailures = 0;
    newStatus = "up";

    // Record state change
    await sequelize.query(
      `INSERT INTO heartbeat_state_changes (heartbeat_hash_id, from_status, to_status, changed_at)
       VALUES (:hashId, :fromStatus, :toStatus, :changedAt)`,
      {
        replacements: {
          hashId,
          fromStatus: previousStatus,
          toStatus: "up",
          changedAt: now.toISOString(),
        },
        type: QueryTypes.INSERT,
      },
    );
  }

  await instance.save();

  // Insert ping record with request metadata
  await HeartbeatPingModel.create({
    hashId: uuidv4(),
    heartbeatHashId: hashId,
    pingedAt: now,
    method: meta?.method ?? "GET",
    userAgent: meta?.userAgent ?? null,
    sourceIp: meta?.sourceIp ?? null,
    headers: meta?.headers ?? {},
    fromStatus: previousStatus,
    toStatus: newStatus,
  });

  return modelToRecord(instance);
}

export async function getHeartbeatPings(
  hashId: string,
  start: Date,
  end: Date,
): Promise<HeartbeatPingRecord[]> {
  const rows = await sequelize.query(
    `SELECT id, hash_id AS "hashId", heartbeat_hash_id AS "heartbeatHashId", pinged_at AS "pingedAt",
            method, user_agent AS "userAgent", source_ip AS "sourceIp",
            headers, from_status AS "fromStatus", to_status AS "toStatus"
     FROM heartbeat_pings
     WHERE heartbeat_hash_id = :hashId
       AND pinged_at >= :start
       AND pinged_at <= :end
     ORDER BY pinged_at DESC`,
    {
      replacements: { hashId, start: start.toISOString(), end: end.toISOString() },
      type: QueryTypes.SELECT,
    },
  );
  return rows as HeartbeatPingRecord[];
}

export async function getHeartbeatPingByHashId(
  heartbeatHashId: string,
  pingHashId: string,
): Promise<HeartbeatPingRecord | null> {
  const rows = await sequelize.query(
    `SELECT id, hash_id AS "hashId", heartbeat_hash_id AS "heartbeatHashId", pinged_at AS "pingedAt",
            method, user_agent AS "userAgent", source_ip AS "sourceIp",
            headers, from_status AS "fromStatus", to_status AS "toStatus"
     FROM heartbeat_pings
     WHERE heartbeat_hash_id = :heartbeatHashId AND hash_id = :pingHashId`,
    {
      replacements: { heartbeatHashId, pingHashId },
      type: QueryTypes.SELECT,
    },
  );
  if (rows.length === 0) return null;
  return rows[0] as HeartbeatPingRecord;
}

export async function getStateChanges(
  hashId: string,
  start: Date,
  end: Date,
): Promise<HeartbeatStateChangeRecord[]> {
  const rows = await sequelize.query(
    `SELECT id, heartbeat_hash_id AS "heartbeatHashId",
            from_status AS "fromStatus", to_status AS "toStatus",
            changed_at AS "changedAt"
     FROM heartbeat_state_changes
     WHERE heartbeat_hash_id = :hashId
       AND changed_at >= :start
       AND changed_at <= :end
     ORDER BY changed_at DESC`,
    {
      replacements: { hashId, start: start.toISOString(), end: end.toISOString() },
      type: QueryTypes.SELECT,
    },
  );
  return rows as HeartbeatStateChangeRecord[];
}

export async function getHeartbeatsDueForCheck(): Promise<HeartbeatRecord[]> {
  const instances = await HeartbeatModel.findAll({
    where: sequelize.literal(
      `status IN ('up', 'late') AND last_ping_at IS NOT NULL`,
    ),
  });
  return instances.map(modelToRecord);
}

export async function transitionStatus(
  hashId: string,
  fromStatus: HeartbeatStatus,
  toStatus: HeartbeatStatus,
): Promise<void> {
  const now = new Date();

  await HeartbeatModel.update(
    { status: toStatus },
    { where: { hashId, status: fromStatus } },
  );

  await sequelize.query(
    `INSERT INTO heartbeat_state_changes (heartbeat_hash_id, from_status, to_status, changed_at)
     VALUES (:hashId, :fromStatus, :toStatus, :changedAt)`,
    {
      replacements: {
        hashId,
        fromStatus,
        toStatus,
        changedAt: now.toISOString(),
      },
      type: QueryTypes.INSERT,
    },
  );
}
