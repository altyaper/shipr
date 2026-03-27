import { getHeartbeatsDueForCheck, transitionStatus } from "./heartbeatRepository";
import { evaluateHeartbeatAlert } from "./heartbeatAlertService";

let intervalHandle: ReturnType<typeof setInterval> | null = null;

async function checkHeartbeats(): Promise<void> {
  try {
    const heartbeats = await getHeartbeatsDueForCheck();
    const now = Date.now();

    for (const hb of heartbeats) {
      const lastPing = new Date(hb.lastPingAt!).getTime();
      const deadline = lastPing + hb.periodSeconds * 1000;
      const graceDeadline = deadline + hb.graceSeconds * 1000;

      if (hb.status === "up" && now > deadline) {
        await transitionStatus(hb.hashId, "up", "late");
      } else if (hb.status === "late" && now > graceDeadline) {
        await transitionStatus(hb.hashId, "late", "down");
        await evaluateHeartbeatAlert(hb);
      }
    }
  } catch (err) {
    console.error("[heartbeat-monitor] Error checking heartbeats:", err);
  }
}

export function startHeartbeatMonitor(): void {
  if (intervalHandle) return;
  console.log("[heartbeat-monitor] Started (30s interval)");
  intervalHandle = setInterval(checkHeartbeats, 30_000);
}

export function stopHeartbeatMonitor(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    console.log("[heartbeat-monitor] Stopped");
  }
}
