import * as fs from "fs";
import * as path from "path";
import * as os from "os";

export interface ShiprConfig {
  apiKey: string;
  serverUrl: string;
}

const CONFIG_DIR = path.join(os.homedir(), ".shipr");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

export function loadConfig(): ShiprConfig | null {
  try {
    const data = fs.readFileSync(CONFIG_FILE, "utf-8");
    return JSON.parse(data) as ShiprConfig;
  } catch {
    return null;
  }
}

export function saveConfig(config: ShiprConfig): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + "\n", {
    mode: 0o600,
  });
}
