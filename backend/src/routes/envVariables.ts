import { Router, type Request, type Response } from "express";
import {
  getAllEnvVariables,
  createEnvVariable,
  updateEnvVariable,
  deleteEnvVariable,
} from "../services/envVariableRepository";

const router = Router();

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

// GET /api/env-variables
router.get("/env-variables", async (req: Request, res: Response) => {
  try {
    const variables = await getAllEnvVariables(req.user!.id);
    res.json(
      variables.map((v) => ({
        hashId: v.hashId,
        key: v.key,
        value: v.isSecret ? null : v.value,
        isSecret: v.isSecret,
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("[env-variables] Failed to list:", err);
    res.status(500).json({ error: "Failed to list environment variables" });
  }
});

// POST /api/env-variables
router.post("/env-variables", async (req: Request, res: Response) => {
  const { key, value, isSecret } = req.body;

  if (!key || typeof key !== "string") {
    res.status(400).json({ error: "key is required and must be a string" });
    return;
  }
  if (!KEY_PATTERN.test(key)) {
    res.status(400).json({
      error:
        "key must start with a letter or underscore and contain only letters, digits, and underscores",
    });
    return;
  }
  if (value === undefined || value === null || typeof value !== "string") {
    res.status(400).json({ error: "value is required and must be a string" });
    return;
  }
  if (typeof isSecret !== "boolean") {
    res.status(400).json({ error: "isSecret is required and must be a boolean" });
    return;
  }

  try {
    const variable = await createEnvVariable(key, value, isSecret, req.user!.id);
    res.status(201).json({
      hashId: variable.hashId,
      key: variable.key,
      value: isSecret ? null : variable.value,
      isSecret: variable.isSecret,
      createdAt: variable.createdAt.toISOString(),
      updatedAt: variable.updatedAt.toISOString(),
    });
  } catch (err: any) {
    if (err.name === "SequelizeUniqueConstraintError") {
      res.status(409).json({ error: `Key "${key}" already exists` });
      return;
    }
    console.error("[env-variables] Failed to create:", err);
    res.status(500).json({ error: "Failed to create environment variable" });
  }
});

// PUT /api/env-variables/:hashId
router.put("/env-variables/:hashId", async (req: Request, res: Response) => {
  const { key, value } = req.body;
  const hashId = req.params.hashId as string;

  if (!key || typeof key !== "string") {
    res.status(400).json({ error: "key is required and must be a string" });
    return;
  }
  if (!KEY_PATTERN.test(key)) {
    res.status(400).json({
      error:
        "key must start with a letter or underscore and contain only letters, digits, and underscores",
    });
    return;
  }
  if (value !== undefined && typeof value !== "string") {
    res.status(400).json({ error: "value must be a string when provided" });
    return;
  }

  try {
    const variable = await updateEnvVariable(hashId, key, value, req.user!.id);
    if (!variable) {
      res.status(404).json({ error: "Environment variable not found" });
      return;
    }
    res.json({
      hashId: variable.hashId,
      key: variable.key,
      value: variable.isSecret ? null : variable.value,
      isSecret: variable.isSecret,
      createdAt: variable.createdAt.toISOString(),
      updatedAt: variable.updatedAt.toISOString(),
    });
  } catch (err: any) {
    if (err.name === "SequelizeUniqueConstraintError") {
      res.status(409).json({ error: `Key "${key}" already exists` });
      return;
    }
    console.error("[env-variables] Failed to update:", err);
    res.status(500).json({ error: "Failed to update environment variable" });
  }
});

// DELETE /api/env-variables/:hashId
router.delete("/env-variables/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  try {
    const deleted = await deleteEnvVariable(hashId, req.user!.id);
    if (!deleted) {
      res.status(404).json({ error: "Environment variable not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("[env-variables] Failed to delete:", err);
    res.status(500).json({ error: "Failed to delete environment variable" });
  }
});

export default router;
