export interface Check {
  id: number;
  hashId: string;
  name: string;
  scriptContent: string;
  environment: string;
  userId: string;
  previousRunStatus: string | null;
  scheduleInterval: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCheckRequest {
  name: string;
  script: string;
  environment?: string;
  scheduleInterval?: number | null;
}

export interface CreateCheckResponse {
  hashId: string;
  id: number;
}

export interface GetCheckResponse {
  hashId: string;
  id: number;
  name: string;
  script: string;
  environment: string;
  scheduleInterval: number | null;
  createdAt: string;
  updatedAt: string;
}
