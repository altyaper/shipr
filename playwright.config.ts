import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  retries: 2,
  use: {
    ignoreHTTPSErrors: true,
  },
  workers: 2,
});
