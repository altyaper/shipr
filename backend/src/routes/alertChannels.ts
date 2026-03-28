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
router.get("/alert-channels", async (req: Request, res: Response) => {
  try {
    const channels = await getAllAlertChannels(req.user!.id);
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
    const channel = await createAlertChannel(type, name, config ?? {}, req.user!.id);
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
    const channel = await getAlertChannelByHashId(hashId, req.user!.id);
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
      req.user!.id,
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

// POST /api/alert-channels/test-webhook
router.post("/alert-channels/test-webhook", async (req: Request, res: Response) => {
  const { method, url, name, body: bodyTemplate, headers: customHeaders } = req.body;

  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "url is required" });
    return;
  }

  const httpMethod = (method || "POST").toUpperCase();
  const timestamp = new Date().toISOString();

  const testVariables: Record<string, string> = {
    CHECK_NAME: "Test Check",
    CHECK_ID: "test-check-123",
    CHECK_ENVIRONMENT: "test",
    CHECK_STATUS: "failed",
    CHECK_TAGS: '["test"]',
    ALERT_TITLE: "Check 'Test Check' has failed",
    CONSECUTIVE_FAILURES: "1",
    REMINDER_NUMBER: "0",
    CHANNEL_NAME: name || "Test Webhook",
    TIMESTAMP: timestamp,
    RESPONSE_TIME: "250",
    ERROR_MESSAGE: "Test alert — no real error",
    RESULT_LINK: "https://app.example.com/events/test-event-123",
  };

  let resolvedBody: string;
  if (bodyTemplate && typeof bodyTemplate === "string") {
    resolvedBody = bodyTemplate.replace(
      /\{\{(\w+)\}\}/g,
      (_, key) => testVariables[key] ?? `{{${key}}}`,
    );
  } else {
    resolvedBody = JSON.stringify({
      checkName: testVariables.CHECK_NAME,
      environment: testVariables.CHECK_ENVIRONMENT,
      consecutiveFails: 1,
      reminderNumber: null,
      channelName: testVariables.CHANNEL_NAME,
      timestamp,
    });
  }

  const fetchHeaders: Record<string, string> = { "Content-Type": "application/json" };
  if (Array.isArray(customHeaders)) {
    for (const h of customHeaders) {
      if (h.key && typeof h.key === "string") {
        fetchHeaders[h.key] = h.value ?? "";
      }
    }
  }

  try {
    const response = await fetch(url, {
      method: httpMethod,
      headers: fetchHeaders,
      body: resolvedBody,
    });
    res.json({ ok: response.ok, status: response.status });
  } catch (err: any) {
    res.status(502).json({ ok: false, error: err.message || "Request failed" });
  }
});

// DELETE /api/alert-channels/:hashId
router.delete("/alert-channels/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  try {
    const deleted = await deleteAlertChannel(hashId, req.user!.id);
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
