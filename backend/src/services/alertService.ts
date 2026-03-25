import { getCheckByHashId, getCheckRuns } from "./checkRepository";
import { getEnabledAlertChannels } from "./alertChannelRepository";
import { sendEmail } from "./emailService";
import type { CheckAlertConfig, AlertChannelRecord } from "../types/check";

const GLOBAL_DEFAULTS: CheckAlertConfig = {
  consecutiveFailures: 1,
  maxReminders: 3,
  reminderIntervalMinutes: 15,
};

function getEffectiveConfig(
  alertPolicy: string,
  alertConfig: CheckAlertConfig | null,
): CheckAlertConfig {
  if (alertPolicy === "custom" && alertConfig) {
    return alertConfig;
  }
  return GLOBAL_DEFAULTS;
}

/**
 * Evaluates whether alerts should be sent after a failed check run.
 *
 * Counts recent consecutive failures and compares against the check's
 * configured threshold (per-check custom or global defaults).
 * Dispatches to all enabled alert channels.
 */
export async function evaluateAlert(checkHashId: string): Promise<void> {
  try {
    const check = await getCheckByHashId(checkHashId);
    if (!check) return;

    const config = getEffectiveConfig(check.alertPolicy, check.alertConfig);

    // Look back far enough to find consecutive failures
    const lookbackMs = 24 * 60 * 60 * 1000; // 24 hours
    const since = new Date(Date.now() - lookbackMs);
    const runs = await getCheckRuns(checkHashId, since);

    if (runs.length === 0) return;

    // Count consecutive failures from the most recent run backwards
    let consecutiveFails = 0;
    for (let i = runs.length - 1; i >= 0; i--) {
      if (runs[i].status === "failed") {
        consecutiveFails++;
      } else {
        break;
      }
    }

    if (consecutiveFails < config.consecutiveFailures) return;

    // Only alert on the exact threshold hit, not every subsequent failure
    // (unless it's a reminder boundary)
    const failsSinceThreshold = consecutiveFails - config.consecutiveFailures;

    let shouldAlert = false;
    let reminderNumber: number | undefined;

    if (failsSinceThreshold === 0) {
      shouldAlert = true;
    } else if (
      config.maxReminders > 0 &&
      failsSinceThreshold > 0 &&
      failsSinceThreshold <= config.maxReminders
    ) {
      shouldAlert = true;
      reminderNumber = failsSinceThreshold;
    }

    if (!shouldAlert) return;

    const allChannels = await getEnabledAlertChannels();
    const channels = check.alertChannelIds.length > 0
      ? allChannels.filter((ch) => check.alertChannelIds.includes(ch.hashId))
      : allChannels;
    await Promise.allSettled(
      channels.map((channel) =>
        dispatchToChannel(channel, checkHashId, check.name, check.environment, consecutiveFails, reminderNumber),
      ),
    );
  } catch (err) {
    console.error("[alert] Failed to evaluate alert:", err);
  }
}

async function dispatchToChannel(
  channel: AlertChannelRecord,
  checkHashId: string,
  checkName: string,
  environment: string,
  consecutiveFails: number,
  reminderNumber?: number,
): Promise<void> {
  if (channel.type === "email") {
    const email = channel.config.email as string;
    if (!email) return;
    await sendAlertEmail(email, checkName, environment, consecutiveFails, reminderNumber);
  } else if (channel.type === "webhook") {
    const url = channel.config.url as string;
    const method = (channel.config.method as string) || "POST";
    const bodyTemplate = channel.config.body as string | undefined;
    const customHeaders = channel.config.headers as { key: string; value: string }[] | undefined;
    if (!url) return;

    const extraHeaders: Record<string, string> = {};
    if (Array.isArray(customHeaders)) {
      for (const h of customHeaders) {
        if (h.key) extraHeaders[h.key] = h.value ?? "";
      }
    }

    const defaultPayload = {
      checkName,
      environment,
      consecutiveFails,
      reminderNumber: reminderNumber ?? null,
      channelName: channel.name,
      timestamp: new Date().toISOString(),
    };

    if (bodyTemplate) {
      const variables: Record<string, string> = {
        CHECK_NAME: checkName,
        CHECK_ID: checkHashId,
        CHECK_ENVIRONMENT: environment,
        CHECK_STATUS: "failed",
        CHECK_TAGS: "[]",
        ALERT_TITLE: reminderNumber
          ? `[Reminder #${reminderNumber}] Check '${checkName}' is still failing`
          : `Check '${checkName}' has failed`,
        CONSECUTIVE_FAILURES: String(consecutiveFails),
        REMINDER_NUMBER: String(reminderNumber ?? 0),
        CHANNEL_NAME: channel.name,
        TIMESTAMP: new Date().toISOString(),
        RESPONSE_TIME: "0",
        ERROR_MESSAGE: "",
        RESULT_LINK: "",
      };
      const resolvedBody = bodyTemplate.replace(
        /\{\{(\w+)\}\}/g,
        (_, key) => variables[key] ?? `{{${key}}}`,
      );
      await sendWebhookAlert(url, method, resolvedBody, extraHeaders);
    } else {
      await sendWebhookAlert(url, method, JSON.stringify(defaultPayload), extraHeaders);
    }
  }
}

async function sendAlertEmail(
  to: string,
  checkName: string,
  environment: string,
  consecutiveFails: number,
  reminderNumber?: number,
): Promise<void> {
  const isReminder = reminderNumber != null;
  const subject = isReminder
    ? `[Reminder #${reminderNumber}] Check "${checkName}" is still failing`
    : `Check "${checkName}" is failing`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px;">
      <h2 style="color: #e53e3e; margin-bottom: 8px;">
        ${isReminder ? `Reminder #${reminderNumber}` : "Alert"}: Check Failed
      </h2>
      <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Check</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${checkName}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Environment</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${environment}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Consecutive Failures</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${consecutiveFails}</td>
        </tr>
      </table>
      <p style="color: #8b949e; font-size: 13px;">Sent by Shipr Alerts</p>
    </div>
  `;

  await sendEmail({ to, subject, html });
}

async function sendWebhookAlert(
  url: string,
  method: string,
  body: string,
  extraHeaders?: Record<string, string>,
): Promise<void> {
  try {
    const response = await fetch(url, {
      method: method.toUpperCase(),
      headers: { "Content-Type": "application/json", ...extraHeaders },
      body,
    });
    console.log(`[alert] Webhook ${method} ${url} responded ${response.status}`);
  } catch (err) {
    console.error(`[alert] Webhook ${method} ${url} failed:`, err);
  }
}
