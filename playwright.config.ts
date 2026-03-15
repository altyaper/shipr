import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    ignoreHTTPSErrors: true,
  },
  workers: 2,
});
