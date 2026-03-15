import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

export interface RunCheckRequest {
  script: string;
  environment: string;
}

export interface RunCheckResponse {
  jobId: string;
}

export type JobStatus = "queued" | "running" | "completed" | "failed";

export interface JobResult {
  status: JobStatus;
  logs?: string;
  error?: string;
}

export async function runCheck(payload: RunCheckRequest): Promise<RunCheckResponse> {
  const { data } = await client.post<RunCheckResponse>("/run-check", payload);
  return data;
}

export async function getJobStatus(jobId: string): Promise<JobResult> {
  const { data } = await client.get<JobResult>(`/job/${jobId}`);
  return data;
}
