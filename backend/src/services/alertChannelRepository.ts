import { v4 as uuidv4 } from "uuid";
import { AlertChannel as AlertChannelModel } from "../models";
import type { AlertChannelRecord, AlertChannelType } from "../types/check";

function modelToRecord(m: AlertChannelModel): AlertChannelRecord {
  return {
    id: m.id,
    hashId: m.hashId,
    type: m.type as AlertChannelType,
    name: m.name,
    config: m.config,
    enabled: m.enabled,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export async function createAlertChannel(
  type: AlertChannelType,
  name: string,
  config: Record<string, any>,
  userId?: number,
): Promise<AlertChannelRecord> {
  const hashId = uuidv4();
  const instance = await AlertChannelModel.create({ hashId, type, name, config, userId: userId ?? null });
  return modelToRecord(instance);
}

export async function getAllAlertChannels(userId?: number): Promise<AlertChannelRecord[]> {
  const where: Record<string, any> = {};
  if (userId !== undefined) where.userId = userId;
  const instances = await AlertChannelModel.findAll({
    where,
    order: [["created_at", "DESC"]],
  });
  return instances.map(modelToRecord);
}

export async function getAlertChannelByHashId(hashId: string, userId?: number): Promise<AlertChannelRecord | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await AlertChannelModel.findOne({ where });
  if (!instance) return null;
  return modelToRecord(instance);
}

export async function getEnabledAlertChannels(): Promise<AlertChannelRecord[]> {
  const instances = await AlertChannelModel.findAll({
    where: { enabled: true },
    order: [["created_at", "DESC"]],
  });
  return instances.map(modelToRecord);
}

export async function updateAlertChannel(
  hashId: string,
  name: string,
  config: Record<string, any>,
  enabled: boolean,
  userId?: number,
): Promise<AlertChannelRecord | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await AlertChannelModel.findOne({ where });
  if (!instance) return null;

  instance.name = name;
  instance.config = config;
  instance.enabled = enabled;
  await instance.save();

  return modelToRecord(instance);
}

export async function deleteAlertChannel(hashId: string, userId?: number): Promise<boolean> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await AlertChannelModel.findOne({ where });
  if (!instance) return false;
  await instance.destroy();
  return true;
}
