// --- Shipr instrumentation (auto-injected) ---
import * as __shiprFs from "fs";
const __shiprConsole: Array<{
  level: string;
  text: string;
  timestamp: string;
}> = [];
const __shiprNetwork: Array<{
  url: string;
  method: string;
  status: number;
  resourceType: string;
  durationMs: number;
}> = [];
const __shiprNavigations: Array<{
  url: string;
  domainLookupMs: number;
  connectionMs: number;
  secureConnectionMs: number;
  requestMs: number;
  responseMs: number;
}> = [];
const __shiprReqTimings = new Map<string, number>();

test.beforeEach(async ({ page }) => {
  page.on("console", (msg) => {
    __shiprConsole.push({
      level: msg.type(),
      text: msg.text(),
      timestamp: new Date().toISOString(),
    });
  });

  page.on("request", (req) => {
    __shiprReqTimings.set(req.url() + "|" + req.method(), Date.now());
  });

  page.on("requestfinished", async (req) => {
    const res = await req.response();
    const key = req.url() + "|" + req.method();
    const startTime = __shiprReqTimings.get(key) ?? Date.now();
    __shiprNetwork.push({
      url: req.url(),
      method: req.method(),
      status: res ? res.status() : 0,
      resourceType: req.resourceType(),
      durationMs: Date.now() - startTime,
    });

    if (req.resourceType() === "document") {
      try {
        const t = req.timing();
        __shiprNavigations.push({
          url: req.url(),
          domainLookupMs:
            t.domainLookupEnd >= 0 && t.domainLookupStart >= 0
              ? t.domainLookupEnd - t.domainLookupStart
              : -1,
          connectionMs:
            t.connectEnd >= 0 && t.connectStart >= 0
              ? t.connectEnd - t.connectStart
              : -1,
          secureConnectionMs:
            t.secureConnectionStart >= 0
              ? t.connectEnd - t.secureConnectionStart
              : -1,
          requestMs:
            t.responseStart >= 0 && t.requestStart >= 0
              ? t.responseStart - t.requestStart
              : -1,
          responseMs:
            t.responseEnd >= 0 && t.responseStart >= 0
              ? t.responseEnd - t.responseStart
              : -1,
        });
      } catch {}
    }
  });

  page.on("requestfailed", (req) => {
    const key = req.url() + "|" + req.method();
    const startTime = __shiprReqTimings.get(key) ?? Date.now();
    __shiprNetwork.push({
      url: req.url(),
      method: req.method(),
      status: 0,
      resourceType: req.resourceType(),
      durationMs: Date.now() - startTime,
    });
  });
});

test.afterAll(async () => {
  __shiprFs.writeFileSync(
    "/app/tests/shipr-traces.json",
    JSON.stringify({
      console: __shiprConsole,
      network: __shiprNetwork,
      navigations: __shiprNavigations,
    }),
  );
});
// --- End Shipr instrumentation ---

import { test, expect } from "@playwright/test";

test("test prenuvo login", async ({ page }) => {
  await page.goto("https://prenuvo.com/");
  const page1Promise = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Login" }).click();
  const page1 = await page1Promise;
  await page1.getByRole("textbox", { name: "Email" }).click();
  await page1
    .getByRole("textbox", { name: "Email" })
    .fill("jorgechavzns@gmail.com");
  await page1.getByRole("button", { name: "Continue" }).click();
  await page1.getByRole("textbox", { name: "Password" }).click();
  await page1.getByRole("textbox", { name: "Password" }).press("CapsLock");
  await page1
    .getByRole("textbox", { name: "Password" })
    .fill("Kevinmitnick17&p");
  await page1.getByRole("button", { name: "Continue" }).click();
});
