import { Heartbeat as HeartbeatModel } from "../models";
import { getEnabledAlertChannels } from "./alertChannelRepository";
import { sendEmail } from "./emailService";
import type { HeartbeatRecord, HeartbeatAlertConfig } from "../types/heartbeat";
import type { AlertChannelRecord } from "../types/check";

const GLOBAL_DEFAULTS: HeartbeatAlertConfig = {
  consecutiveFailures: 1,
  failingForMinutes: 0,
};

function getEffectiveConfig(
  alertPolicy: string,
  alertConfig: Record<string, any>,
): HeartbeatAlertConfig {
  if (alertPolicy === "custom" && alertConfig) {
    return {
      consecutiveFailures: alertConfig.consecutiveFailures ?? GLOBAL_DEFAULTS.consecutiveFailures,
      failingForMinutes: alertConfig.failingForMinutes ?? GLOBAL_DEFAULTS.failingForMinutes,
    };
  }
  return GLOBAL_DEFAULTS;
}

export async function evaluateHeartbeatAlert(heartbeat: HeartbeatRecord): Promise<void> {
  try {
    // Increment consecutive_failures
    await HeartbeatModel.update(
      { consecutiveFailures: HeartbeatModel.sequelize!.literal("consecutive_failures + 1") },
      { where: { hashId: heartbeat.hashId } },
    );
    const newFailures = heartbeat.consecutiveFailures + 1;

    const config = getEffectiveConfig(heartbeat.alertPolicy, heartbeat.alertConfig);

    // Check if we should alert based on consecutive failures threshold
    if (newFailures < config.consecutiveFailures) return;

    // Resolve alert channels
    const allChannels = await getEnabledAlertChannels();
    let channels: AlertChannelRecord[];

    if (heartbeat.alertChannelIds.length > 0) {
      channels = allChannels.filter((ch) => heartbeat.alertChannelIds.includes(ch.hashId));
    } else {
      channels = allChannels;
    }

    // Filter by notificationEvents.failure
    channels = channels.filter((ch) => {
      const events = ch.config.notificationEvents as Record<string, boolean> | undefined;
      if (!events) return true;
      return events.failure !== false;
    });

    if (channels.length === 0) return;

    const downtimeMinutes = heartbeat.lastPingAt
      ? Math.round((Date.now() - new Date(heartbeat.lastPingAt).getTime()) / 60000)
      : 0;

    await Promise.allSettled(
      channels.map((channel) =>
        dispatchToChannel(channel, heartbeat, newFailures, downtimeMinutes),
      ),
    );
  } catch (err) {
    console.error("[heartbeat-alert] Failed to evaluate alert:", err);
  }
}

async function dispatchToChannel(
  channel: AlertChannelRecord,
  heartbeat: HeartbeatRecord,
  consecutiveFailures: number,
  downtimeMinutes: number,
): Promise<void> {
  if (channel.type === "email") {
    const email = channel.config.email as string;
    if (!email) return;
    await sendHeartbeatAlertEmail(email, heartbeat, consecutiveFailures, downtimeMinutes);
  } else if (channel.type === "webhook") {
    const url = channel.config.url as string;
    const method = (channel.config.method as string) || "POST";
    if (!url) return;

    const customHeaders = channel.config.headers as { key: string; value: string }[] | undefined;
    const extraHeaders: Record<string, string> = {};
    if (Array.isArray(customHeaders)) {
      for (const h of customHeaders) {
        if (h.key) extraHeaders[h.key] = h.value ?? "";
      }
    }

    const payload = {
      alertType: "heartbeat_down",
      heartbeatName: heartbeat.name,
      heartbeatHashId: heartbeat.hashId,
      status: "down",
      periodSeconds: heartbeat.periodSeconds,
      graceSeconds: heartbeat.graceSeconds,
      lastPingAt: heartbeat.lastPingAt ? new Date(heartbeat.lastPingAt).toISOString() : null,
      consecutiveFailures,
      downtimeMinutes,
      channelName: channel.name,
      timestamp: new Date().toISOString(),
    };

    try {
      const response = await fetch(url, {
        method: method.toUpperCase(),
        headers: { "Content-Type": "application/json", ...extraHeaders },
        body: JSON.stringify(payload),
      });
      console.log(`[heartbeat-alert] Webhook ${method} ${url} responded ${response.status}`);
    } catch (err) {
      console.error(`[heartbeat-alert] Webhook ${method} ${url} failed:`, err);
    }
  }
}

async function sendHeartbeatAlertEmail(
  to: string,
  heartbeat: HeartbeatRecord,
  consecutiveFailures: number,
  downtimeMinutes: number,
): Promise<void> {
  const subject = `Heartbeat "${heartbeat.name}" is down`;

  const lastPingText = heartbeat.lastPingAt
    ? new Date(heartbeat.lastPingAt).toLocaleString()
    : "Never";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px;">
      <h2 style="color: #e53e3e; margin-bottom: 8px;">
        Alert: Heartbeat Down
      </h2>
      <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Heartbeat</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${heartbeat.name}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Expected Period</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${heartbeat.periodSeconds}s</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Last Ping</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${lastPingText}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Downtime</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${downtimeMinutes} minute(s)</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Consecutive Failures</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${consecutiveFailures}</td>
        </tr>
      </table>
      <p style="color: #8b949e; font-size: 13px;">Sent by Shipr Alerts</p>
    </div>
  `;

  await sendEmail({ to, subject, html });
}
