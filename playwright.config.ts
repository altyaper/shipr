import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  retries: 3,
  use: {
    ignoreHTTPSErrors: true,
  },
  workers: 2,
});
