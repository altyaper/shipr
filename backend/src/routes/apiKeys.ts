import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { ApiKey, User } from "../models";

const router = Router();
const SALT_ROUNDS = 10;

function generateHashId(): string {
  return uuidv4().replace(/-/g, "").slice(0, 32);
}

function generateApiKey(): string {
  return "sk_" + crypto.randomBytes(24).toString("hex");
}

// GET /api/auth/api-keys
router.get("/", async (req: Request, res: Response) => {
  const user = req.user as InstanceType<typeof User>;
  const keys = await ApiKey.findAll({
    where: { userId: user.id },
    attributes: ["hashId", "name", "keyPrefix", "createdAt"],
    order: [["createdAt", "DESC"]],
  });
  res.json(keys);
});

// POST /api/auth/api-keys
router.post("/", async (req: Request, res: Response) => {
  try {
    const user = req.user as InstanceType<typeof User>;
    const { name } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "Name is required" });
      return;
    }

    const rawKey = generateApiKey();
    const keyHash = await bcrypt.hash(rawKey, SALT_ROUNDS);
    const keyPrefix = rawKey.slice(0, 8);

    const apiKey = await ApiKey.create({
      hashId: generateHashId(),
      userId: user.id,
      name: name.trim(),
      keyHash,
      keyPrefix,
    });

    res.status(201).json({
      hashId: apiKey.hashId,
      name: apiKey.name,
      key: rawKey,
      keyPrefix: apiKey.keyPrefix,
      createdAt: apiKey.createdAt,
    });
  } catch (err) {
    console.error("[api-keys] create error:", err);
    res.status(500).json({ error: "Failed to create API key" });
  }
});

// DELETE /api/auth/api-keys/:hashId
router.delete("/:hashId", async (req: Request, res: Response) => {
  try {
    const user = req.user as InstanceType<typeof User>;
    const apiKey = await ApiKey.findOne({
      where: { hashId: req.params.hashId, userId: user.id },
    });

    if (!apiKey) {
      res.status(404).json({ error: "API key not found" });
      return;
    }

    await apiKey.destroy();
    res.json({ message: "API key deleted" });
  } catch (err) {
    console.error("[api-keys] delete error:", err);
    res.status(500).json({ error: "Failed to delete API key" });
  }
});

export default router;
