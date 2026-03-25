import { getCheckByHashId, getCheckRuns } from "./checkRepository";
import { getEnabledAlertChannels } from "./alertChannelRepository";
import { sendEmail } from "./emailService";
import { normalizeStatus } from "./degradationAnalyzer";
import type { CheckAlertConfig, AlertChannelRecord, CheckRunStatus } from "../types/check";

type AlertType = "failure" | "degradation" | "recovery";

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
 * Filters channels based on their notificationEvents config.
 * Channels without notificationEvents config receive all alerts (backwards compat).
 */
function filterByNotificationEvents(
  channels: AlertChannelRecord[],
  alertType: AlertType,
): AlertChannelRecord[] {
  return channels.filter((ch) => {
    const events = ch.config.notificationEvents as
      | Record<string, boolean>
      | undefined;
    if (!events) return true;
    return events[alertType] !== false;
  });
}

/**
 * Determines the alert type based on the previous and current status.
 * Returns null if no alert should be fired for this transition.
 */
function determineAlertType(
  previousStatus: CheckRunStatus | null,
  currentStatus: CheckRunStatus,
): AlertType | null {
  const prev = previousStatus ? normalizeStatus(previousStatus) : null;

  if (currentStatus === "failed") {
    // Any transition to failed triggers a failure alert
    if (prev === "failed") return null; // handled by reminder logic
    return "failure";
  }

  if (currentStatus === "degraded") {
    if (prev === "degraded") return null; // suppress duplicate
    if (prev === "failed") return "recovery"; // partial recovery
    return "degradation"; // healthy/null → degraded
  }

  if (currentStatus === "healthy") {
    if (prev === "failed" || prev === "degraded") return "recovery";
    return null; // healthy → healthy, no alert
  }

  return null;
}

/**
 * Evaluates whether alerts should be sent after a check run.
 *
 * Handles three alert types:
 * - failure: fires on transition to failed, with consecutive-failure counting + reminders
 * - degradation: fires once on transition to degraded
 * - recovery: fires on transition from failed/degraded to healthy (or degraded from failed)
 */
export async function evaluateAlert(checkHashId: string): Promise<void> {
  try {
    const check = await getCheckByHashId(checkHashId);
    if (!check) return;

    const config = getEffectiveConfig(check.alertPolicy, check.alertConfig);

    const lookbackMs = 24 * 60 * 60 * 1000;
    const since = new Date(Date.now() - lookbackMs);
    const runs = await getCheckRuns(checkHashId, since);

    if (runs.length === 0) return;

    const currentStatus = normalizeStatus(runs[runs.length - 1].status);

    // Find the previous different status to detect transitions
    const previousStatus: CheckRunStatus | null =
      check.previousRunStatus ? normalizeStatus(check.previousRunStatus) : null;

    // For failure alerts, preserve the existing consecutive-failure logic
    if (currentStatus === "failed") {
      let consecutiveFails = 0;
      for (let i = runs.length - 1; i >= 0; i--) {
        if (normalizeStatus(runs[i].status) === "failed") {
          consecutiveFails++;
        } else {
          break;
        }
      }

      if (consecutiveFails < config.consecutiveFailures) return;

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
      const channels = filterByNotificationEvents(
        check.alertChannelIds.length > 0
          ? allChannels.filter((ch) => check.alertChannelIds.includes(ch.hashId))
          : allChannels,
        "failure",
      );
      await Promise.allSettled(
        channels.map((channel) =>
          dispatchToChannel(
            channel, checkHashId, check.name, check.environment,
            "failure", currentStatus, previousStatus,
            consecutiveFails, reminderNumber,
          ),
        ),
      );
      return;
    }

    // For degradation and recovery alerts
    const alertType = determineAlertType(previousStatus, currentStatus);
    if (!alertType) return;

    const allChannels = await getEnabledAlertChannels();
    const channels = filterByNotificationEvents(
      check.alertChannelIds.length > 0
        ? allChannels.filter((ch) => check.alertChannelIds.includes(ch.hashId))
        : allChannels,
      alertType,
    );
    await Promise.allSettled(
      channels.map((channel) =>
        dispatchToChannel(
          channel, checkHashId, check.name, check.environment,
          alertType, currentStatus, previousStatus,
        ),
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
  alertType: AlertType,
  currentStatus: CheckRunStatus,
  previousStatus: CheckRunStatus | null,
  consecutiveFails?: number,
  reminderNumber?: number,
): Promise<void> {
  if (channel.type === "email") {
    const email = channel.config.email as string;
    if (!email) return;
    await sendAlertEmail(
      email, checkName, environment, alertType,
      currentStatus, previousStatus, consecutiveFails, reminderNumber,
    );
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
      alertType,
      currentStatus,
      previousStatus,
      consecutiveFails: consecutiveFails ?? null,
      reminderNumber: reminderNumber ?? null,
      channelName: channel.name,
      timestamp: new Date().toISOString(),
    };

    if (bodyTemplate) {
      const alertTitle = alertType === "failure"
        ? (reminderNumber
          ? `[Reminder #${reminderNumber}] Check '${checkName}' is still failing`
          : `Check '${checkName}' has failed`)
        : alertType === "degradation"
          ? `Check '${checkName}' is degraded`
          : `Check '${checkName}' has recovered`;

      const variables: Record<string, string> = {
        CHECK_NAME: checkName,
        CHECK_ID: checkHashId,
        CHECK_ENVIRONMENT: environment,
        CHECK_STATUS: currentStatus,
        CHECK_TAGS: "[]",
        ALERT_TYPE: alertType,
        ALERT_TITLE: alertTitle,
        PREVIOUS_STATUS: previousStatus ?? "unknown",
        CONSECUTIVE_FAILURES: String(consecutiveFails ?? 0),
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
  alertType: AlertType,
  currentStatus: CheckRunStatus,
  previousStatus: CheckRunStatus | null,
  consecutiveFails?: number,
  reminderNumber?: number,
): Promise<void> {
  const isReminder = reminderNumber != null;
  const colorMap: Record<AlertType, string> = {
    failure: "#e53e3e",
    degradation: "#d29922",
    recovery: "#38a169",
  };
  const headerColor = colorMap[alertType];

  const subject = alertType === "failure"
    ? (isReminder
      ? `[Reminder #${reminderNumber}] Check "${checkName}" is still failing`
      : `Check "${checkName}" is failing`)
    : alertType === "degradation"
      ? `Check "${checkName}" is degraded`
      : `Check "${checkName}" has recovered`;

  const headerText = alertType === "failure"
    ? (isReminder ? `Reminder #${reminderNumber}: Check Failed` : "Alert: Check Failed")
    : alertType === "degradation"
      ? "Alert: Check Degraded"
      : "Recovery: Check Healthy";

  let statusRow = "";
  if (previousStatus) {
    statusRow = `
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Status Transition</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${previousStatus} → ${currentStatus}</td>
        </tr>`;
  }

  const failsRow = consecutiveFails != null ? `
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Consecutive Failures</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${consecutiveFails}</td>
        </tr>` : "";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px;">
      <h2 style="color: ${headerColor}; margin-bottom: 8px;">
        ${headerText}
      </h2>
      <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Check</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${checkName}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; border: 1px solid #30363d; font-weight: 600;">Environment</td>
          <td style="padding: 8px 12px; border: 1px solid #30363d;">${environment}</td>
        </tr>${statusRow}${failsRow}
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
