import { test as base, expect } from "@playwright/test";

interface ConsoleEntry {
  level: string;
  text: string;
  timestamp: string;
}

interface NetworkEntry {
  url: string;
  method: string;
  status: number;
  resourceType: string;
  durationMs: number;
}

interface NavigationEntry {
  url: string;
  domainLookupMs: number;
  connectionMs: number;
  secureConnectionMs: number;
  requestMs: number;
  responseMs: number;
  fcpMs: number | null;
  lcpMs: number | null;
  domContentLoadedMs: number | null;
  loadedMs: number | null;
}

export interface ShiprTraces {
  console: ConsoleEntry[];
  network: NetworkEntry[];
  navigations: NavigationEntry[];
}

/**
 * Extended Playwright test fixture that captures console logs, network
 * requests, and navigation timing. Traces are attached to the test result
 * so the ShiprReporter can read them and send them to the ingest API.
 *
 * Usage:
 *   import { test, expect } from '@shipr/playwright-reporter/fixture';
 */
export const test = base.extend<{ _shiprTracing: void }>({
  // eslint-disable-next-line no-empty-pattern
  _shiprTracing: [async ({ page }, use, testInfo) => {
    const consoleLogs: ConsoleEntry[] = [];
    const networkLogs: NetworkEntry[] = [];
    const navigations: NavigationEntry[] = [];
    const reqTimings = new Map<string, number>();

    // Inject Web Vitals observers before any navigation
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

    // Console logs
    page.on("console", (msg) => {
      consoleLogs.push({
        level: msg.type(),
        text: msg.text(),
        timestamp: new Date().toISOString(),
      });
    });

    // Network request timing
    page.on("request", (req) => {
      reqTimings.set(req.url() + "|" + req.method(), Date.now());
    });

    // Successful network requests
    page.on("requestfinished", async (req) => {
      const res = await req.response();
      const key = req.url() + "|" + req.method();
      const startTime = reqTimings.get(key) ?? Date.now();
      networkLogs.push({
        url: req.url(),
        method: req.method(),
        status: res ? res.status() : 0,
        resourceType: req.resourceType(),
        durationMs: Date.now() - startTime,
      });

      // Capture navigation timing for document requests
      if (req.resourceType() === "document") {
        try {
          const t = req.timing();
          navigations.push({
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
        } catch { /* timing may not be available */ }
      }
    });

    // Failed network requests
    page.on("requestfailed", (req) => {
      const key = req.url() + "|" + req.method();
      const startTime = reqTimings.get(key) ?? Date.now();
      networkLogs.push({
        url: req.url(),
        method: req.method(),
        status: 0,
        resourceType: req.resourceType(),
        durationMs: Date.now() - startTime,
      });
    });

    // Run the test
    await use();

    // Collect Web Vitals after the test
    if (navigations.length > 0) {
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
        const first = navigations[0];
        first.fcpMs = vitals.fcpMs;
        first.lcpMs = vitals.lcpMs;
        first.domContentLoadedMs = vitals.domContentLoadedMs;
        first.loadedMs = vitals.loadedMs;
      } catch { /* page may have closed */ }
    }

    // Attach traces to the test result so the reporter can read them
    const traces: ShiprTraces = {
      console: consoleLogs,
      network: networkLogs,
      navigations,
    };

    await testInfo.attach("shipr-traces", {
      body: JSON.stringify(traces),
      contentType: "application/json",
    });
  }, { auto: true }],
});

export { expect };
