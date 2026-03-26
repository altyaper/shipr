// @ts-nocheck
// --- Shipr instrumentation (auto-injected) ---
import * as __shiprFs from "fs";
const __shiprConsole: Array<{ level: string; text: string; timestamp: string }> = [];
const __shiprNetwork: Array<{ url: string; method: string; status: number; resourceType: string; durationMs: number }> = [];
const __shiprNavigations: Array<{ url: string; domainLookupMs: number; connectionMs: number; secureConnectionMs: number; requestMs: number; responseMs: number; fcpMs: number | null; lcpMs: number | null; domContentLoadedMs: number | null; loadedMs: number | null }> = [];
const __shiprReqTimings = new Map<string, number>();
let __shiprScreenshotIndex = 0;

test.beforeEach(async ({ page }) => {
  // Wrap page.screenshot() to auto-save when no path is provided
  const __origScreenshot = page.screenshot.bind(page);
  page.screenshot = async (options?: any) => {
    const buffer = await __origScreenshot(options);
    if (!options?.path) {
      __shiprScreenshotIndex++;
      const autoPath = `/app/tests/screenshot-${__shiprScreenshotIndex}.png`;
      __shiprFs.writeFileSync(autoPath, buffer);
    }
    return buffer;
  };
  // Inject Web Vitals observers before any navigation so they capture FCP and LCP
  await page.addInitScript(() => {
    (window as any).__shiprFcp = null;
    (window as any).__shiprLcp = null;

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === "first-contentful-paint") {
          (window as any).__shiprFcp = entry.startTime;
        }
      }
    }).observe({ type: "paint", buffered: true });

    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      if (entries.length > 0) {
        (window as any).__shiprLcp = entries[entries.length - 1].startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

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
          domainLookupMs: t.domainLookupEnd >= 0 && t.domainLookupStart >= 0 ? t.domainLookupEnd - t.domainLookupStart : -1,
          connectionMs: t.connectEnd >= 0 && t.connectStart >= 0 ? t.connectEnd - t.connectStart : -1,
          secureConnectionMs: t.secureConnectionStart >= 0 ? t.connectEnd - t.secureConnectionStart : -1,
          requestMs: t.responseStart >= 0 && t.requestStart >= 0 ? t.responseStart - t.requestStart : -1,
          responseMs: t.responseEnd >= 0 && t.responseStart >= 0 ? t.responseEnd - t.responseStart : -1,
          fcpMs: null,
          lcpMs: null,
          domContentLoadedMs: null,
          loadedMs: null,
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

test.afterEach(async ({ page }) => {
  if (__shiprNavigations.length === 0) return;
  try {
    const vitals = await page.evaluate(() => {
      const t = performance.timing;
      return {
        fcpMs: (window as any).__shiprFcp as number | null,
        lcpMs: (window as any).__shiprLcp as number | null,
        domContentLoadedMs: t.domContentLoadedEventEnd > 0 ? t.domContentLoadedEventEnd - t.navigationStart : null,
        loadedMs: t.loadEventEnd > 0 ? t.loadEventEnd - t.navigationStart : null,
      };
    });
    const first = __shiprNavigations[0];
    first.fcpMs = vitals.fcpMs;
    first.lcpMs = vitals.lcpMs;
    first.domContentLoadedMs = vitals.domContentLoadedMs;
    first.loadedMs = vitals.loadedMs;
  } catch {}
});

test.afterAll(async () => {
  __shiprFs.writeFileSync(
    "/app/tests/shipr-traces.json",
    JSON.stringify({ console: __shiprConsole, network: __shiprNetwork, navigations: __shiprNavigations }),
  );
});
// --- End Shipr instrumentation ---
