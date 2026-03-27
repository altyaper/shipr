export type HeartbeatStatus = "new" | "up" | "late" | "down";

export interface HeartbeatAlertConfig {
  consecutiveFailures: number;
  failingForMinutes: number;
}

export interface HeartbeatRecord {
  id: number;
  hashId: string;
  name: string;
  status: HeartbeatStatus;
  periodSeconds: number;
  graceSeconds: number;
  lastPingAt: Date | null;
  alertPolicy: string;
  alertConfig: HeartbeatAlertConfig | Record<string, any>;
  alertChannelIds: string[];
  consecutiveFailures: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface HeartbeatPingRecord {
  id: number;
  hashId: string;
  heartbeatHashId: string;
  pingedAt: Date;
  method: string;
  userAgent: string | null;
  sourceIp: string | null;
  headers: Record<string, string>;
  fromStatus: string | null;
  toStatus: string | null;
}

export interface PingRequestMeta {
  method: string;
  userAgent: string | null;
  sourceIp: string | null;
  headers: Record<string, string>;
}

export interface HeartbeatStateChangeRecord {
  id: number;
  heartbeatHashId: string;
  fromStatus: string;
  toStatus: string;
  changedAt: Date;
}

export interface CreateHeartbeatRequest {
  hashId?: string;
  name: string;
  periodSeconds: number;
  graceSeconds: number;
  alertPolicy?: string;
  alertConfig?: HeartbeatAlertConfig;
  alertChannelIds?: string[];
}
