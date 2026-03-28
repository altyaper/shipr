import { Resend } from "resend";

let resend: Resend;

function getClient(): Resend {
  if (!resend) {
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  return resend;
}

function getFromAddress(): string {
  return process.env.RESEND_FROM || "onboarding@resend.dev";
}

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.warn("[email] RESEND_API_KEY not set, skipping email");
    return;
  }

  const { error } = await getClient().emails.send({
    from: getFromAddress(),
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
  });

  if (error) {
    console.log(error);

    throw new Error(error.message);
  }

  console.log(`[email] Sent to ${payload.to}: ${payload.subject}`);
}

export async function sendTestEmail(to: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY not configured");
  }

  const { error } = await getClient().emails.send({
    from: getFromAddress(),
    to,
    subject: "Shipr - Test Email",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px;">Email Configuration Working</h2>
        <p style="color: #555; margin: 0 0 16px;">
          This is a test email from <strong>Shipr</strong>. If you received this,
          your email alerts are configured correctly.
        </p>
        <p style="color: #888; font-size: 13px; margin: 0;">
          Sent at ${new Date().toISOString()}
        </p>
      </div>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }

  console.log(`[email] Test email sent to ${to}`);
}
