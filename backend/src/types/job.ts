export type JobStatus = "queued" | "running" | "healthy" | "degraded" | "failed";

export interface TestStep {
  title: string;
  category: string;
  duration: number;
  error?: { message: string; stack?: string };
  steps?: TestStep[];
}

export interface ReportScreenshot {
  name: string;
  body: string; // base64 data URI
}

export interface TestResult {
  status: "passed" | "failed" | "timedOut" | "skipped";
  duration: number;
  error?: { message: string; stack?: string };
  steps: TestStep[];
}

export interface PlaywrightTestReport {
  suites: Array<{
    title: string;
    specs: Array<{
      title: string;
      tests: Array<{
        title: string;
        status: "passed" | "failed" | "timedOut" | "skipped";
        retryCount: number;
        results: TestResult[];
      }>;
    }>;
  }>;
  screenshots: ReportScreenshot[];
}

export interface ConsoleEntry {
  level: string;
  text: string;
  timestamp: string;
}

export interface NetworkEntry {
  url: string;
  method: string;
  status: number;
  resourceType: string;
  durationMs: number;
}

export interface NavigationEntry {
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

export interface Job {
  id: string;
  script: string;
  environment: string;
  status: JobStatus;
  logs: string;
  error?: string;
  report?: PlaywrightTestReport;
  checkHashId?: string;
  createdAt: Date;
  updatedAt: Date;
}
