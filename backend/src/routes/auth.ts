import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import crypto from "crypto";
import passport from "../config/passport";
import { User, ApiKey } from "../models";
import { requireAuth } from "../middleware/auth";
import { sendEmail } from "../services/emailService";
import { v4 as uuidv4 } from "uuid";

const router = Router();

const APP_URL = process.env.APP_URL || "http://localhost:5173";
const SALT_ROUNDS = 12;

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function generateHashId(): string {
  return uuidv4().replace(/-/g, "").slice(0, 32);
}

// POST /api/auth/signup
router.post("/signup", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" });
      return;
    }

    const existingUser = await User.findOne({
      where: { email: email.toLowerCase() },
    });
    if (existingUser) {
      res
        .status(409)
        .json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const emailConfirmationToken = generateToken();
    const emailConfirmationExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000,
    ); // 24 hours

    const user = await User.create({
      hashId: generateHashId(),
      email: email.toLowerCase(),
      passwordHash,
      isEmailConfirmed: false,
      emailConfirmationToken,
      emailConfirmationExpiresAt,
    });

    const confirmUrl = `${APP_URL}/auth/confirm-email?token=${emailConfirmationToken}`;
    console.log(`[auth] Confirmation URL for ${user.email}: ${confirmUrl}`);

    try {
      await sendEmail({
        to: user.email,
        subject: "Confirm your email — Shipr",
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
            <h2 style="margin: 0 0 12px;">Welcome to Shipr</h2>
            <p style="color: #555; margin: 0 0 16px;">
              Click the button below to confirm your email address and get started.
            </p>
            <a href="${confirmUrl}" style="display: inline-block; background: #1976d2; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 500;">
              Confirm Email
            </a>
            <p style="color: #888; font-size: 13px; margin: 16px 0 0;">
              This link expires in 24 hours. If you didn't create this account, you can ignore this email.
            </p>
          </div>
        `,
      });
    } catch (emailErr) {
      console.warn("[auth] Failed to send confirmation email:", emailErr);
    }

    res.status(201).json({
      message: "Account created. Please check your email to confirm.",
    });
  } catch (err) {
    console.error("[auth] signup error:", err);
    res.status(500).json({ error: "Failed to create account" });
  }
});

// POST /api/auth/login
router.post("/login", (req: Request, res: Response, next: NextFunction) => {
  passport.authenticate("local", (err: any, user: any, info: any) => {
    if (err) {
      return res.status(500).json({ error: "Login failed" });
    }
    if (!user) {
      return res
        .status(401)
        .json({ error: info?.message || "Invalid credentials" });
    }
    if (!user.isEmailConfirmed) {
      return res.status(403).json({
        code: "EMAIL_NOT_CONFIRMED",
        error: "Please confirm your email before logging in",
        email: user.email,
      });
    }
    req.logIn(user, (loginErr) => {
      if (loginErr) {
        return res.status(500).json({ error: "Login failed" });
      }
      return res.json({
        user: {
          hashId: user.hashId,
          email: user.email,
        },
      });
    });
  })(req, res, next);
});

// POST /api/auth/logout
router.post("/logout", (req: Request, res: Response) => {
  req.logout((err) => {
    if (err) {
      res.status(500).json({ error: "Logout failed" });
      return;
    }
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ message: "Logged out" });
    });
  });
});

// GET /api/auth/me
router.get("/me", requireAuth, (req: Request, res: Response) => {
  const user = req.user as InstanceType<typeof User>;
  res.json({
    user: {
      hashId: user.hashId,
      email: user.email,
      avatarUrl: user.avatarUrl,
      isEmailConfirmed: user.isEmailConfirmed,
    },
  });
});

// GET /api/auth/cli — browser-based CLI login
// Shows a confirmation page, then creates an API key and redirects to the CLI callback
router.get("/cli", (req: Request, res: Response) => {
  const callbackPort = req.query.port as string;
  if (!callbackPort || !/^\d+$/.test(callbackPort)) {
    res.status(400).send("Missing or invalid port parameter.");
    return;
  }

  if (!req.isAuthenticated()) {
    // Store the CLI auth URL and redirect to login
    const returnUrl = `/api/auth/cli?port=${callbackPort}`;
    res.redirect(`/?returnTo=${encodeURIComponent(returnUrl)}`);
    return;
  }

  const user = req.user as InstanceType<typeof User>;
  const callbackUrl = `http://localhost:${callbackPort}/callback`;

  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Shipr CLI Login</title>
      <style>
        body { font-family: -apple-system, system-ui, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #0a0a0a; color: #fafafa; }
        .card { background: #1a1a1a; border: 1px solid #333; border-radius: 12px; padding: 40px; max-width: 400px; text-align: center; }
        h1 { font-size: 24px; margin: 0 0 8px; }
        p { color: #888; margin: 8px 0 24px; }
        .email { color: #60a5fa; font-weight: 500; }
        button { background: #fff; color: #000; border: none; padding: 12px 32px; border-radius: 8px; font-size: 16px; cursor: pointer; font-weight: 500; }
        button:hover { background: #e0e0e0; }
        .spinner { display: none; margin: 16px auto 0; }
        .error { color: #f87171; margin-top: 16px; display: none; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>Shipr CLI Login</h1>
        <p>Authorize the CLI as <span class="email">${user.email}</span></p>
        <button id="authorize" onclick="authorize()">Authorize CLI</button>
        <p class="spinner" id="spinner">Creating API key...</p>
        <p class="error" id="error"></p>
      </div>
      <script>
        async function authorize() {
          const btn = document.getElementById('authorize');
          const spinner = document.getElementById('spinner');
          const error = document.getElementById('error');
          btn.style.display = 'none';
          spinner.style.display = 'block';
          try {
            const res = await fetch('/api/auth/cli/authorize?port=${callbackPort}', { method: 'POST', credentials: 'include' });
            const data = await res.json();
            if (data.callbackUrl) {
              window.location.href = data.callbackUrl;
            } else {
              throw new Error(data.error || 'Unknown error');
            }
          } catch (err) {
            spinner.style.display = 'none';
            error.style.display = 'block';
            error.textContent = err.message;
            btn.style.display = 'inline-block';
          }
        }
      </script>
    </body>
    </html>
  `);
});

// POST /api/auth/cli/authorize — creates an API key and returns the callback URL
router.post("/cli/authorize", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const callbackPort = req.query.port as string;
  if (!callbackPort || !/^\d+$/.test(callbackPort)) {
    res.status(400).json({ error: "Missing port parameter" });
    return;
  }

  try {
    const user = req.user as InstanceType<typeof User>;

    const rawKey = "sk_" + crypto.randomBytes(24).toString("hex");
    const keyHash = await bcrypt.hash(rawKey, 10);
    const keyPrefix = rawKey.slice(0, 8);

    await ApiKey.create({
      hashId: uuidv4().replace(/-/g, "").slice(0, 32),
      userId: user.id,
      name: "Shipr CLI",
      keyHash,
      keyPrefix,
    });

    const callbackUrl = `http://localhost:${callbackPort}/callback?key=${encodeURIComponent(rawKey)}&email=${encodeURIComponent(user.email)}`;
    res.json({ callbackUrl });
  } catch (err) {
    console.error("[auth] CLI authorize error:", err);
    res.status(500).json({ error: "Failed to create API key" });
  }
});

// GET /api/auth/confirm-email?token=xxx
router.get("/confirm-email", async (req: Request, res: Response) => {
  try {
    const { token } = req.query;

    if (!token || typeof token !== "string") {
      res.status(400).json({ error: "Invalid token" });
      return;
    }

    const user = await User.findOne({
      where: { emailConfirmationToken: token },
    });

    if (!user) {
      res.status(400).json({ error: "Invalid or expired token" });
      return;
    }

    if (
      user.emailConfirmationExpiresAt &&
      user.emailConfirmationExpiresAt < new Date()
    ) {
      res.status(400).json({
        error: "Token has expired. Please request a new confirmation email.",
      });
      return;
    }

    await user.update({
      isEmailConfirmed: true,
      emailConfirmationToken: null,
      emailConfirmationExpiresAt: null,
    });

    // Auto-login after confirmation
    req.logIn(user, (err) => {
      if (err) {
        res.status(500).json({ error: "Email confirmed but login failed" });
        return;
      }
      res.json({ message: "Email confirmed", redirect: "/app" });
    });
  } catch (err) {
    console.error("[auth] confirm-email error:", err);
    res.status(500).json({ error: "Failed to confirm email" });
  }
});

// POST /api/auth/resend-confirmation
router.post("/resend-confirmation", async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ error: "Email is required" });
      return;
    }

    const user = await User.findOne({ where: { email: email.toLowerCase() } });

    if (!user || user.isEmailConfirmed) {
      // Don't reveal whether the account exists
      res.json({
        message:
          "If an unconfirmed account exists, a new confirmation email has been sent.",
      });
      return;
    }

    const emailConfirmationToken = generateToken();
    const emailConfirmationExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000,
    );

    await user.update({ emailConfirmationToken, emailConfirmationExpiresAt });

    const confirmUrl = `${APP_URL}/auth/confirm-email?token=${emailConfirmationToken}`;
    await sendEmail({
      to: user.email,
      subject: "Confirm your email — Shipr",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h2 style="margin: 0 0 12px;">Confirm your email</h2>
          <p style="color: #555; margin: 0 0 16px;">
            Click the button below to confirm your email address.
          </p>
          <a href="${confirmUrl}" style="display: inline-block; background: #1976d2; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 500;">
            Confirm Email
          </a>
          <p style="color: #888; font-size: 13px; margin: 16px 0 0;">
            This link expires in 24 hours.
          </p>
        </div>
      `,
    });

    res.json({
      message:
        "If an unconfirmed account exists, a new confirmation email has been sent.",
    });
  } catch (err) {
    console.error("[auth] resend-confirmation error:", err);
    res.status(500).json({ error: "Failed to resend confirmation" });
  }
});

// POST /api/auth/forgot-password
router.post("/forgot-password", async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ error: "Email is required" });
      return;
    }

    // Always return success to prevent user enumeration
    const user = await User.findOne({ where: { email: email.toLowerCase() } });

    if (user) {
      const passwordResetToken = generateToken();
      const passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await user.update({ passwordResetToken, passwordResetExpiresAt });

      const resetUrl = `${APP_URL}/auth/reset-password?token=${passwordResetToken}`;
      await sendEmail({
        to: user.email,
        subject: "Reset your password — Shipr",
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
            <h2 style="margin: 0 0 12px;">Reset your password</h2>
            <p style="color: #555; margin: 0 0 16px;">
              Click the button below to reset your password. This link expires in 1 hour.
            </p>
            <a href="${resetUrl}" style="display: inline-block; background: #1976d2; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 500;">
              Reset Password
            </a>
            <p style="color: #888; font-size: 13px; margin: 16px 0 0;">
              If you didn't request this, you can ignore this email.
            </p>
          </div>
        `,
      });
    }

    res.json({
      message:
        "If an account exists with that email, a password reset link has been sent.",
    });
  } catch (err) {
    console.error("[auth] forgot-password error:", err);
    res.status(500).json({ error: "Failed to process request" });
  }
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      res.status(400).json({ error: "Token and password are required" });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" });
      return;
    }

    const user = await User.findOne({ where: { passwordResetToken: token } });

    if (!user) {
      res.status(400).json({ error: "Invalid or expired token" });
      return;
    }

    if (
      user.passwordResetExpiresAt &&
      user.passwordResetExpiresAt < new Date()
    ) {
      res.status(400).json({
        error: "Token has expired. Please request a new password reset.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    await user.update({
      passwordHash,
      passwordResetToken: null,
      passwordResetExpiresAt: null,
    });

    res.json({ message: "Password has been reset. You can now log in." });
  } catch (err) {
    console.error("[auth] reset-password error:", err);
    res.status(500).json({ error: "Failed to reset password" });
  }
});

// DELETE /api/auth/account — permanently delete the authenticated user
router.delete("/account", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  try {
    const user = req.user as InstanceType<typeof User>;
    await user.destroy();

    req.logout((err) => {
      if (err) {
        res.status(500).json({ error: "Account deleted but session cleanup failed" });
        return;
      }
      req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.json({ message: "Account deleted" });
      });
    });
  } catch (err) {
    console.error("[auth] delete-account error:", err);
    res.status(500).json({ error: "Failed to delete account" });
  }
});

// GET /api/auth/google — initiate Google OAuth flow
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] }),
);

// GET /api/auth/google/callback — handle Google OAuth callback
router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: `${APP_URL}/auth/login` }),
  (_req: Request, res: Response) => {
    res.redirect(`${APP_URL}/app`);
  },
);

// GET /api/auth/github — initiate GitHub OAuth flow
router.get(
  "/github",
  passport.authenticate("github", { scope: ["user:email"] }),
);

// GET /api/auth/github/callback — handle GitHub OAuth callback
router.get(
  "/github/callback",
  passport.authenticate("github", { failureRedirect: `${APP_URL}/auth/login` }),
  (_req: Request, res: Response) => {
    res.redirect(`${APP_URL}/app`);
  },
);

export default router;
