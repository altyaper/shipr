export type JobStatus = "queued" | "running" | "completed" | "failed";

export interface TestStep {
  title: string;
  category: string;
  duration: number;
  error?: { message: string; stack?: string };
  steps?: TestStep[];
}

export interface PlaywrightTestReport {
  suites: Array<{
    title: string;
    specs: Array<{
      title: string;
      tests: Array<{
        title: string;
        status: "passed" | "failed" | "timedOut" | "skipped";
        duration: number;
        error?: { message: string; stack?: string };
        steps: TestStep[];
      }>;
    }>;
  }>;
}

export interface Job {
  id: string;
  script: string;
  environment: string;
  status: JobStatus;
  logs: string;
  error?: string;
  report?: PlaywrightTestReport;
  createdAt: Date;
  updatedAt: Date;
}
