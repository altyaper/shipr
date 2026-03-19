import { v4 as uuidv4 } from "uuid";
import { SetupScript as SetupScriptModel } from "../models";
import type { SetupScript } from "../types/check";

function generateHashId(): string {
  return uuidv4();
}

function modelToSetupScript(m: SetupScriptModel): SetupScript {
  return {
    id: m.id,
    hashId: m.hashId,
    name: m.name,
    scriptContent: m.scriptContent,
    description: m.description ?? null,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export async function createSetupScript(
  name: string,
  scriptContent: string,
  description?: string | null,
): Promise<SetupScript> {
  const hashId = generateHashId();
  const instance = await SetupScriptModel.create({
    hashId,
    name,
    scriptContent,
    description: description ?? null,
  });
  return modelToSetupScript(instance);
}

export async function getAllSetupScripts(): Promise<SetupScript[]> {
  const instances = await SetupScriptModel.findAll({
    order: [["created_at", "DESC"]],
  });
  return instances.map(modelToSetupScript);
}

export async function getSetupScriptByHashId(hashId: string): Promise<SetupScript | null> {
  const instance = await SetupScriptModel.findOne({ where: { hashId } });
  if (!instance) return null;
  return modelToSetupScript(instance);
}

export async function updateSetupScript(
  hashId: string,
  name: string,
  scriptContent: string,
  description?: string | null,
): Promise<SetupScript | null> {
  const instance = await SetupScriptModel.findOne({ where: { hashId } });
  if (!instance) return null;

  instance.name = name;
  instance.scriptContent = scriptContent;
  instance.description = description ?? null;
  await instance.save();

  return modelToSetupScript(instance);
}

export async function deleteSetupScript(hashId: string): Promise<boolean> {
  const instance = await SetupScriptModel.findOne({ where: { hashId } });
  if (!instance) return false;
  await instance.destroy();
  return true;
}
