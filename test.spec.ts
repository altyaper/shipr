import { test, expect } from "@playwright/test";

test("homepage loads", async ({ page }) => {
  await page.goto("https://changologs.com");
  await expect(page).toHaveTitle(/Changologs/);
});
