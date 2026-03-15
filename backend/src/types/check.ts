export interface Check {
  id: number;
  hashId: string;
  name: string;
  scriptContent: string;
  environment: string;
  userId: string;
  previousRunStatus: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCheckRequest {
  name: string;
  script: string;
  environment?: string;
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
  createdAt: string;
  updatedAt: string;
}
