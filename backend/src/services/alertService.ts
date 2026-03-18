import { getCheckByHashId, getCheckRuns } from "./checkRepository";
import { sendEmail } from "./emailService";
import type { CheckAlertConfig } from "../types/check";

const GLOBAL_DEFAULTS: CheckAlertConfig = {
  consecutiveFailures: 1,
  maxReminders: 3,
  reminderIntervalMinutes: 15,
};

const DEFAULT_CHANNEL = "jorgechavzns@gmail.com";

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
 * Evaluates whether an alert email should be sent after a failed check run.
 *
 * Counts recent consecutive failures and compares against the check's
 * configured threshold (per-check custom or global defaults).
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

    if (failsSinceThreshold === 0) {
      // First alert
      await sendAlertEmail(check.name, check.environment, consecutiveFails);
      return;
    }

    // Reminders: send on every reminderIntervalMinutes-worth of additional failures
    // Approximate by checking if we're at a reminder boundary
    if (
      config.maxReminders > 0 &&
      failsSinceThreshold > 0 &&
      failsSinceThreshold <= config.maxReminders
    ) {
      await sendAlertEmail(
        check.name,
        check.environment,
        consecutiveFails,
        failsSinceThreshold,
      );
    }
  } catch (err) {
    console.error("[alert] Failed to evaluate alert:", err);
  }
}

async function sendAlertEmail(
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

  await sendEmail({ to: DEFAULT_CHANNEL, subject, html });
}
