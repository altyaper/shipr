import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import jobEvents from "../services/jobEvents";
import type { JobUpdateEvent } from "../services/jobEvents";

// Map of jobId -> Set of subscribed WebSocket clients
const subscriptions = new Map<string, Set<WebSocket>>();

export function setupWebSocketServer(httpServer: Server): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    let subscribedJobId: string | null = null;

    ws.on("message", (raw) => {
      let msg: { type: string; jobId?: string };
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
    });

    ws.on("close", () => {
      if (subscribedJobId) {
        const subs = subscriptions.get(subscribedJobId);
        if (subs) {
          subs.delete(ws);
          if (subs.size === 0) subscriptions.delete(subscribedJobId);
        }
      }
    });
  });

  // Listen for job events and broadcast to subscribed clients
  jobEvents.on("job:update", (event: JobUpdateEvent) => {
    const subs = subscriptions.get(event.jobId);
    if (!subs || subs.size === 0) return;

    const message = JSON.stringify({
      type: "job:update",
      jobId: event.jobId,
      status: event.status,
      logs: event.logs,
      error: event.error,
      report: event.report,
    });

    for (const ws of subs) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }

    // Clean up subscriptions for terminal states
    if (event.status === "healthy" || event.status === "degraded" || event.status === "failed") {
      subscriptions.delete(event.jobId);
    }
  });

  console.log("[shipr] WebSocket server created at /ws");
  return wss;
}
