import * as readline from "readline";
import * as http from "http";
import chalk from "chalk";
import { saveConfig } from "../config";

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export async function loginCommand(options: {
  token?: boolean;
}): Promise<void> {
  if (options.token) {
    await tokenLogin();
  } else {
    await browserLogin();
  }
}

// ── Browser-based login ─────────────────────────────────────────────────

async function browserLogin(): Promise<void> {
  const serverUrl =
    (await prompt("Server URL (default: http://localhost:3000): ")) ||
    "http://localhost:3000";

  console.log(chalk.bold("\nOpening browser to authenticate...\n"));

  const { key, email } = await startCallbackServer(serverUrl);

  // Validate the key
  const ora = (await import("ora")).default;
  const spinner = ora("Validating API key...").start();

  try {
    const res = await fetch(`${serverUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${key}` },
    });

    if (!res.ok) {
      spinner.fail(chalk.red("API key validation failed."));
      process.exit(1);
    }

    spinner.succeed(chalk.green(`Authenticated as ${email}`));
    saveConfig({ apiKey: key, serverUrl });
    console.log(chalk.dim("Config saved to ~/.shipr/config.json"));
  } catch (err) {
    spinner.fail(
      chalk.red(
        `Could not connect to server: ${err instanceof Error ? err.message : err}`
      )
    );
    process.exit(1);
  }
}

function startCallbackServer(
  serverUrl: string
): Promise<{ key: string; email: string }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url || "/", `http://localhost`);

      if (url.pathname === "/callback") {
        const key = url.searchParams.get("key");
        const email = url.searchParams.get("email") || "unknown";

        if (!key) {
          res.writeHead(400, { "Content-Type": "text/html" });
          res.end(successPage("Authentication failed", "No API key received.", true));
          reject(new Error("No API key received from server."));
          server.close();
          return;
        }

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(successPage("CLI Authenticated!", `Logged in as ${email}. You can close this tab.`, false));

        // Give the browser a moment to render, then resolve
        setTimeout(() => {
          server.close();
          resolve({ key, email });
        }, 500);
      } else {
        res.writeHead(404);
        res.end("Not found");
      }
    });

    // Listen on a random available port
    server.listen(0, () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to start callback server"));
        return;
      }

      const port = addr.port;
      const authUrl = `${serverUrl}/api/auth/cli?port=${port}`;

      console.log(chalk.dim(`Callback server listening on port ${port}`));
      console.log(chalk.dim(`If the browser doesn't open, visit:\n${authUrl}\n`));

      // Open the browser
      openBrowser(authUrl);
    });

    server.on("error", (err) => {
      reject(err);
    });

    // Timeout after 5 minutes
    setTimeout(() => {
      server.close();
      reject(new Error("Login timed out after 5 minutes."));
    }, 5 * 60 * 1000);
  });
}

function openBrowser(url: string): void {
  const { exec } = require("child_process");
  const cmd =
    process.platform === "darwin"
      ? `open "${url}"`
      : process.platform === "win32"
        ? `start "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd);
}

function successPage(title: string, message: string, isError: boolean): string {
  const color = isError ? "#f87171" : "#4ade80";
  return `
    <!DOCTYPE html>
    <html>
    <head><title>${title}</title>
    <style>
      body { font-family: -apple-system, system-ui, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #0a0a0a; color: #fafafa; }
      .card { background: #1a1a1a; border: 1px solid #333; border-radius: 12px; padding: 40px; max-width: 400px; text-align: center; }
      h1 { color: ${color}; font-size: 24px; margin: 0 0 12px; }
      p { color: #888; }
    </style>
    </head>
    <body><div class="card"><h1>${title}</h1><p>${message}</p></div></body>
    </html>
  `;
}

// ── Token-based login (manual) ──────────────────────────────────────────

async function tokenLogin(): Promise<void> {
  console.log(chalk.bold("Shipr CLI Login (token mode)\n"));

  const apiKey = await prompt("API Key: ");
  if (!apiKey) {
    console.error(chalk.red("API key is required."));
    process.exit(1);
  }

  const serverUrl =
    (await prompt("Server URL (default: http://localhost:3000): ")) ||
    "http://localhost:3000";

  const ora = (await import("ora")).default;
  const spinner = ora("Validating API key...").start();

  try {
    const res = await fetch(`${serverUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (!res.ok) {
      spinner.fail(chalk.red("Invalid API key or server unreachable."));
      process.exit(1);
    }

    const user = (await res.json()) as { user?: { email?: string; name?: string } };
    const name = user.user?.name || user.user?.email || "unknown user";
    spinner.succeed(chalk.green(`Authenticated as ${name}`));

    saveConfig({ apiKey, serverUrl });
    console.log(chalk.dim("Config saved to ~/.shipr/config.json"));
  } catch (err) {
    spinner.fail(
      chalk.red(
        `Could not connect to server: ${err instanceof Error ? err.message : err}`
      )
    );
    process.exit(1);
  }
}
