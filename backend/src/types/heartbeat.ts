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
  heartbeatHashId: string;
  pingedAt: Date;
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
