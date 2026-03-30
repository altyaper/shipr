import * as readline from "readline";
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

export async function loginCommand(): Promise<void> {
  console.log(chalk.bold("Shipr CLI Login\n"));

  const apiKey = await prompt("API Key: ");
  if (!apiKey) {
    console.error(chalk.red("API key is required."));
    process.exit(1);
  }

  const serverUrl =
    (await prompt("Server URL (default: http://localhost:3000): ")) ||
    "http://localhost:3000";

  // Validate the key by calling /api/auth/me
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

    const user = (await res.json()) as { email?: string; name?: string };
    spinner.succeed(
      chalk.green(
        `Authenticated as ${user.name || user.email || "unknown user"}`
      )
    );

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
