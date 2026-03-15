import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

export interface RunCheckRequest {
  script: string;
  environment: string;
  checkHashId?: string;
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

// --- Save/Get Check ---

export interface SaveCheckRequest {
  name: string;
  script: string;
  environment: string;
}

export interface SaveCheckResponse {
  hashId: string;
  id: number;
}

export interface SavedCheck {
  hashId: string;
  id: number;
  name: string;
  script: string;
  environment: string;
  previousRunStatus: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function saveCheck(payload: SaveCheckRequest): Promise<SaveCheckResponse> {
  const { data } = await client.post<SaveCheckResponse>("/checks", payload);
  return data;
}

export async function getCheck(hashId: string): Promise<SavedCheck> {
  const { data } = await client.get<SavedCheck>(`/checks/${hashId}`);
  return data;
}
