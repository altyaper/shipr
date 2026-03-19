import { Router, type Request, type Response } from "express";
import {
  createAlertChannel,
  getAllAlertChannels,
  getAlertChannelByHashId,
  updateAlertChannel,
  deleteAlertChannel,
} from "../services/alertChannelRepository";

const router = Router();

// GET /api/alert-channels
router.get("/alert-channels", async (_req: Request, res: Response) => {
  try {
    const channels = await getAllAlertChannels();
    res.json(
      channels.map((ch) => ({
        hashId: ch.hashId,
        type: ch.type,
        name: ch.name,
        config: ch.config,
        enabled: ch.enabled,
        createdAt: ch.createdAt.toISOString(),
        updatedAt: ch.updatedAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("[alert-channels] Failed to list channels:", err);
    res.status(500).json({ error: "Failed to list alert channels" });
  }
});

// POST /api/alert-channels
router.post("/alert-channels", async (req: Request, res: Response) => {
  const { type, name, config } = req.body;

  if (!type || (type !== "email" && type !== "webhook")) {
    res.status(400).json({ error: "type must be 'email' or 'webhook'" });
    return;
  }
  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }

  try {
    const channel = await createAlertChannel(type, name, config ?? {});
    res.status(201).json({
      hashId: channel.hashId,
      type: channel.type,
      name: channel.name,
      config: channel.config,
      enabled: channel.enabled,
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[alert-channels] Failed to create channel:", err);
    res.status(500).json({ error: "Failed to create alert channel" });
  }
});

// GET /api/alert-channels/:hashId
router.get("/alert-channels/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  try {
    const channel = await getAlertChannelByHashId(hashId);
    if (!channel) {
      res.status(404).json({ error: "Alert channel not found" });
      return;
    }
    res.json({
      hashId: channel.hashId,
      type: channel.type,
      name: channel.name,
      config: channel.config,
      enabled: channel.enabled,
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[alert-channels] Failed to get channel:", err);
    res.status(500).json({ error: "Failed to get alert channel" });
  }
});

// PUT /api/alert-channels/:hashId
router.put("/alert-channels/:hashId", async (req: Request, res: Response) => {
  const { name, config, enabled } = req.body;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }

  const hashId = req.params.hashId as string;
  try {
    const channel = await updateAlertChannel(
      hashId,
      name,
      config ?? {},
      enabled ?? true,
    );
    if (!channel) {
      res.status(404).json({ error: "Alert channel not found" });
      return;
    }
    res.json({
      hashId: channel.hashId,
      type: channel.type,
      name: channel.name,
      config: channel.config,
      enabled: channel.enabled,
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[alert-channels] Failed to update channel:", err);
    res.status(500).json({ error: "Failed to update alert channel" });
  }
});

// DELETE /api/alert-channels/:hashId
router.delete("/alert-channels/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  try {
    const deleted = await deleteAlertChannel(hashId);
    if (!deleted) {
      res.status(404).json({ error: "Alert channel not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("[alert-channels] Failed to delete channel:", err);
    res.status(500).json({ error: "Failed to delete alert channel" });
  }
});

export default router;
