import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import jobEvents from "../services/jobEvents";
import type { JobUpdateEvent } from "../services/jobEvents";
import { getActiveJobsByCheck } from "../services/jobStore";

// Map of jobId -> Set of subscribed WebSocket clients
const subscriptions = new Map<string, Set<WebSocket>>();

// Map of checkHashId -> Set of subscribed WebSocket clients
const checkSubscriptions = new Map<string, Set<WebSocket>>();

export function setupWebSocketServer(httpServer: Server): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    let subscribedJobId: string | null = null;
    let subscribedCheckId: string | null = null;

    ws.on("message", (raw) => {
      let msg: { type: string; jobId?: string; checkHashId?: string };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === "subscribe" && msg.jobId) {
        // Unsubscribe from previous job if any
        if (subscribedJobId) {
          const subs = subscriptions.get(subscribedJobId);
          if (subs) {
            subs.delete(ws);
            if (subs.size === 0) subscriptions.delete(subscribedJobId);
          }
        }

        subscribedJobId = msg.jobId;

        if (!subscriptions.has(subscribedJobId)) {
          subscriptions.set(subscribedJobId, new Set());
        }
        subscriptions.get(subscribedJobId)!.add(ws);

        ws.send(JSON.stringify({ type: "subscribed", jobId: subscribedJobId }));
      }

      if (msg.type === "subscribe-check" && msg.checkHashId) {
        // Unsubscribe from previous check if any
        if (subscribedCheckId) {
          const subs = checkSubscriptions.get(subscribedCheckId);
          if (subs) {
            subs.delete(ws);
            if (subs.size === 0) checkSubscriptions.delete(subscribedCheckId);
          }
        }

        subscribedCheckId = msg.checkHashId;

        if (!checkSubscriptions.has(subscribedCheckId)) {
          checkSubscriptions.set(subscribedCheckId, new Set());
        }
        checkSubscriptions.get(subscribedCheckId)!.add(ws);

        ws.send(JSON.stringify({ type: "subscribed-check", checkHashId: subscribedCheckId }));

        // Send current state of any active jobs for this check
        const activeJobs = getActiveJobsByCheck(subscribedCheckId);
        for (const job of activeJobs) {
          ws.send(JSON.stringify({
            type: "job:update",
            jobId: job.id,
            status: job.status,
            logs: job.logs,
            checkHashId: subscribedCheckId,
          }));
        }
      }
    });

    ws.on("close", () => {
      if (subscribedJobId) {
        const subs = subscriptions.get(subscribedJobId);
        if (subs) {
          subs.delete(ws);
          if (subs.size === 0) subscriptions.delete(subscribedJobId);
        }
      }
      if (subscribedCheckId) {
        const subs = checkSubscriptions.get(subscribedCheckId);
        if (subs) {
          subs.delete(ws);
          if (subs.size === 0) checkSubscriptions.delete(subscribedCheckId);
        }
      }
    });
  });

  // Listen for job events and broadcast to subscribed clients
  jobEvents.on("job:update", (event: JobUpdateEvent) => {
    const message = JSON.stringify({
      type: "job:update",
      jobId: event.jobId,
      status: event.status,
      logs: event.logs,
      error: event.error,
      report: event.report,
      checkHashId: event.checkHashId,
    });

    // Broadcast to job-level subscribers
    const subs = subscriptions.get(event.jobId);
    if (subs && subs.size > 0) {
      for (const ws of subs) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(message);
        }
      }
    }

    // Broadcast to check-level subscribers
    if (event.checkHashId) {
      const checkSubs = checkSubscriptions.get(event.checkHashId);
      if (checkSubs && checkSubs.size > 0) {
        for (const ws of checkSubs) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(message);
          }
        }
      }
    }

    // Clean up job-level subscriptions for terminal states
    if (event.status === "healthy" || event.status === "degraded" || event.status === "failed") {
      subscriptions.delete(event.jobId);
    }
  });

  console.log("[shipr] WebSocket server created at /ws");
  return wss;
}
