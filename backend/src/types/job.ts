export type JobStatus = "queued" | "running" | "completed" | "failed";

export interface Job {
  id: string;
  script: string;
  environment: string;
  status: JobStatus;
  logs: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}
