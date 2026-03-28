import { v4 as uuidv4 } from "uuid";
import { EnvironmentVariable } from "../models";
import { encrypt } from "../utils/crypto";

export interface EnvVariableRecord {
  id: number;
  hashId: string;
  key: string;
  value: string;
  isSecret: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function modelToRecord(m: EnvironmentVariable): EnvVariableRecord {
  return {
    id: m.id,
    hashId: m.hashId,
    key: m.key,
    value: m.value,
    isSecret: m.isSecret,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export async function getAllEnvVariables(userId?: number): Promise<EnvVariableRecord[]> {
  const where: Record<string, any> = {};
  if (userId !== undefined) where.userId = userId;
  const instances = await EnvironmentVariable.findAll({
    where,
    order: [["created_at", "DESC"]],
  });
  return instances.map(modelToRecord);
}

export async function createEnvVariable(
  key: string,
  value: string,
  isSecret: boolean,
  userId?: number,
): Promise<EnvVariableRecord> {
  const hashId = uuidv4();
  const storedValue = isSecret ? encrypt(value) : value;
  const instance = await EnvironmentVariable.create({
    hashId,
    key,
    value: storedValue,
    isSecret,
    userId: userId ?? null,
  });
  return modelToRecord(instance);
}

export async function updateEnvVariable(
  hashId: string,
  key: string,
  value?: string,
  userId?: number,
): Promise<EnvVariableRecord | null> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await EnvironmentVariable.findOne({ where });
  if (!instance) return null;

  instance.key = key;
  if (value !== undefined) {
    instance.value = instance.isSecret ? encrypt(value) : value;
  }
  await instance.save();

  return modelToRecord(instance);
}

export async function deleteEnvVariable(hashId: string, userId?: number): Promise<boolean> {
  const where: Record<string, any> = { hashId };
  if (userId !== undefined) where.userId = userId;
  const instance = await EnvironmentVariable.findOne({ where });
  if (!instance) return false;
  await instance.destroy();
  return true;
}
