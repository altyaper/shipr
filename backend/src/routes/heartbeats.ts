import { Router, type Request, type Response } from "express";
import {
  createHeartbeat,
  getAllHeartbeats,
  getHeartbeatByHashId,
  updateHeartbeat,
  deleteHeartbeat,
  recordPing,
  getHeartbeatPings,
  getHeartbeatPingByHashId,
  getStateChanges,
} from "../services/heartbeatRepository";
import type { CreateHeartbeatRequest } from "../types/heartbeat";

// --- Heartbeat CRUD routes (mounted at /api) ---

export const heartbeatsRouter = Router();

// GET /api/heartbeats
heartbeatsRouter.get("/heartbeats", async (req: Request, res: Response) => {
  try {
    const heartbeats = await getAllHeartbeats(req.user!.id);
    res.json(
      heartbeats.map((hb) => ({
        hashId: hb.hashId,
        name: hb.name,
        status: hb.status,
        periodSeconds: hb.periodSeconds,
        graceSeconds: hb.graceSeconds,
        lastPingAt: hb.lastPingAt ? hb.lastPingAt.toISOString() : null,
        alertPolicy: hb.alertPolicy,
        alertConfig: hb.alertConfig,
        alertChannelIds: hb.alertChannelIds,
        consecutiveFailures: hb.consecutiveFailures,
        createdAt: hb.createdAt.toISOString(),
        updatedAt: hb.updatedAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("[heartbeats] Failed to list heartbeats:", err);
    res.status(500).json({ error: "Failed to list heartbeats" });
  }
});

// POST /api/heartbeats
heartbeatsRouter.post("/heartbeats", async (req: Request, res: Response) => {
  const { hashId, name, periodSeconds, graceSeconds, alertPolicy, alertConfig, alertChannelIds } =
    req.body as CreateHeartbeatRequest;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }
  if (typeof periodSeconds !== "number" || periodSeconds <= 0) {
    res.status(400).json({ error: "periodSeconds is required and must be a positive number" });
    return;
  }
  if (typeof graceSeconds !== "number" || graceSeconds < 0) {
    res.status(400).json({ error: "graceSeconds is required and must be a non-negative number" });
    return;
  }

  try {
    const heartbeat = await createHeartbeat({
      hashId,
      name,
      periodSeconds,
      graceSeconds,
      alertPolicy,
      alertConfig,
      alertChannelIds,
      userId: req.user!.id,
    });
    res.status(201).json({
      hashId: heartbeat.hashId,
      name: heartbeat.name,
      status: heartbeat.status,
      periodSeconds: heartbeat.periodSeconds,
      graceSeconds: heartbeat.graceSeconds,
      lastPingAt: null,
      alertPolicy: heartbeat.alertPolicy,
      alertConfig: heartbeat.alertConfig,
      alertChannelIds: heartbeat.alertChannelIds,
      consecutiveFailures: heartbeat.consecutiveFailures,
      createdAt: heartbeat.createdAt.toISOString(),
      updatedAt: heartbeat.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[heartbeats] Failed to create heartbeat:", err);
    res.status(500).json({ error: "Failed to create heartbeat" });
  }
});

// GET /api/heartbeats/:hashId
heartbeatsRouter.get("/heartbeats/:hashId", async (req: Request, res: Response) => {
  try {
    const heartbeat = await getHeartbeatByHashId(req.params.hashId as string, req.user!.id);
    if (!heartbeat) {
      res.status(404).json({ error: "Heartbeat not found" });
      return;
    }
    res.json({
      hashId: heartbeat.hashId,
      name: heartbeat.name,
      status: heartbeat.status,
      periodSeconds: heartbeat.periodSeconds,
      graceSeconds: heartbeat.graceSeconds,
      lastPingAt: heartbeat.lastPingAt ? heartbeat.lastPingAt.toISOString() : null,
      alertPolicy: heartbeat.alertPolicy,
      alertConfig: heartbeat.alertConfig,
      alertChannelIds: heartbeat.alertChannelIds,
      consecutiveFailures: heartbeat.consecutiveFailures,
      createdAt: heartbeat.createdAt.toISOString(),
      updatedAt: heartbeat.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[heartbeats] Failed to get heartbeat:", err);
    res.status(500).json({ error: "Failed to get heartbeat" });
  }
});

// PUT /api/heartbeats/:hashId
heartbeatsRouter.put("/heartbeats/:hashId", async (req: Request, res: Response) => {
  const { name, periodSeconds, graceSeconds, alertPolicy, alertConfig, alertChannelIds } =
    req.body as CreateHeartbeatRequest;

  try {
    const heartbeat = await updateHeartbeat(req.params.hashId as string, {
      name,
      periodSeconds,
      graceSeconds,
      alertPolicy,
      alertConfig,
      alertChannelIds,
    }, req.user!.id);
    if (!heartbeat) {
      res.status(404).json({ error: "Heartbeat not found" });
      return;
    }
    res.json({
      hashId: heartbeat.hashId,
      name: heartbeat.name,
      status: heartbeat.status,
      periodSeconds: heartbeat.periodSeconds,
      graceSeconds: heartbeat.graceSeconds,
      lastPingAt: heartbeat.lastPingAt ? heartbeat.lastPingAt.toISOString() : null,
      alertPolicy: heartbeat.alertPolicy,
      alertConfig: heartbeat.alertConfig,
      alertChannelIds: heartbeat.alertChannelIds,
      consecutiveFailures: heartbeat.consecutiveFailures,
      createdAt: heartbeat.createdAt.toISOString(),
      updatedAt: heartbeat.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[heartbeats] Failed to update heartbeat:", err);
    res.status(500).json({ error: "Failed to update heartbeat" });
  }
});

// DELETE /api/heartbeats/:hashId
heartbeatsRouter.delete("/heartbeats/:hashId", async (req: Request, res: Response) => {
  try {
    const deleted = await deleteHeartbeat(req.params.hashId as string, req.user!.id);
    if (!deleted) {
      res.status(404).json({ error: "Heartbeat not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("[heartbeats] Failed to delete heartbeat:", err);
    res.status(500).json({ error: "Failed to delete heartbeat" });
  }
});

// GET /api/heartbeats/:hashId/pings
heartbeatsRouter.get("/heartbeats/:hashId/pings", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const start = req.query.start ? new Date(req.query.start as string) : new Date(Date.now() - 24 * 60 * 60 * 1000);
  const end = req.query.end ? new Date(req.query.end as string) : new Date();

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    res.status(400).json({ error: "Invalid start or end date" });
    return;
  }

  try {
    const pings = await getHeartbeatPings(hashId, start, end);
    res.json(
      pings.map((p) => ({
        id: p.id,
        hashId: p.hashId,
        pingedAt: new Date(p.pingedAt).toISOString(),
        method: p.method,
        sourceIp: p.sourceIp,
        fromStatus: p.fromStatus,
        toStatus: p.toStatus,
      })),
    );
  } catch (err) {
    console.error("[heartbeats] Failed to get pings:", err);
    res.status(500).json({ error: "Failed to get pings" });
  }
});

// GET /api/heartbeats/:hashId/pings/:pingHashId
heartbeatsRouter.get("/heartbeats/:hashId/pings/:pingHashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const pingHashId = req.params.pingHashId as string;

  try {
    const ping = await getHeartbeatPingByHashId(hashId, pingHashId);
    if (!ping) {
      res.status(404).json({ error: "Ping not found" });
      return;
    }
    res.json({
      id: ping.id,
      hashId: ping.hashId,
      pingedAt: new Date(ping.pingedAt).toISOString(),
      method: ping.method,
      userAgent: ping.userAgent,
      sourceIp: ping.sourceIp,
      headers: ping.headers,
      fromStatus: ping.fromStatus,
      toStatus: ping.toStatus,
    });
  } catch (err) {
    console.error("[heartbeats] Failed to get ping:", err);
    res.status(500).json({ error: "Failed to get ping" });
  }
});

// GET /api/heartbeats/:hashId/state-changes
heartbeatsRouter.get("/heartbeats/:hashId/state-changes", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const start = req.query.start ? new Date(req.query.start as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const end = req.query.end ? new Date(req.query.end as string) : new Date();

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    res.status(400).json({ error: "Invalid start or end date" });
    return;
  }

  try {
    const changes = await getStateChanges(hashId, start, end);
    res.json(
      changes.map((sc) => ({
        id: sc.id,
        fromStatus: sc.fromStatus,
        toStatus: sc.toStatus,
        changedAt: new Date(sc.changedAt).toISOString(),
      })),
    );
  } catch (err) {
    console.error("[heartbeats] Failed to get state changes:", err);
    res.status(500).json({ error: "Failed to get state changes" });
  }
});

// --- Ping endpoint (mounted at root, no /api prefix) ---

export const pingRouter = Router();

async function handlePing(req: Request, res: Response): Promise<void> {
  const hashId = req.params.hashId as string;

  const rawHeaders: Record<string, string> = {};
  for (const [key, val] of Object.entries(req.headers)) {
    if (typeof val === "string") rawHeaders[key] = val;
    else if (Array.isArray(val)) rawHeaders[key] = val.join(", ");
  }

  const meta = {
    method: req.method,
    userAgent: (req.headers["user-agent"] as string) || null,
    sourceIp: (req.ip || req.socket.remoteAddress || null) as string | null,
    headers: rawHeaders,
  };

  try {
    const heartbeat = await recordPing(hashId, meta);
    if (!heartbeat) {
      res.status(404).json({ error: "Heartbeat not found" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[ping] Failed to record ping:", err);
    res.status(500).json({ error: "Failed to record ping" });
  }
}

pingRouter.get("/ping/:hashId", handlePing);
pingRouter.post("/ping/:hashId", handlePing);
