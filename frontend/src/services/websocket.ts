import type { JobStatus } from "./api";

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

export interface JobUpdateMessage {
  type: "job:update";
  jobId: string;
  status: JobStatus;
  logs: string;
  error?: string;
  report?: PlaywrightTestReport;
  checkHashId?: string;
}

type MessageHandler = (msg: JobUpdateMessage) => void;

class WebSocketService {
  private ws: WebSocket | null = null;
  private subscribedJobId: string | null = null;
  private handler: MessageHandler | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private getUrl(): string {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/ws`;
  }

  subscribe(jobId: string, handler: MessageHandler): void {
    this.unsubscribe();
    this.subscribedJobId = jobId;
    this.handler = handler;
    this.reconnectAttempts = 0;
    this.connect();
  }

  unsubscribe(): void {
    this.subscribedJobId = null;
    this.handler = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private connect(): void {
    if (!this.subscribedJobId) return;

    const ws = new WebSocket(this.getUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      ws.send(JSON.stringify({ type: "subscribe", jobId: this.subscribedJobId }));
    };

    ws.onmessage = (event) => {
      let msg: { type: string; jobId?: string; status?: JobStatus; logs?: string; error?: string; report?: PlaywrightTestReport };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === "job:update" && msg.jobId === this.subscribedJobId && this.handler) {
        this.handler(msg as JobUpdateMessage);

        // Auto-unsubscribe on terminal state
        if (msg.status === "healthy" || msg.status === "degraded" || msg.status === "failed") {
          this.subscribedJobId = null;
          this.handler = null;
          ws.close();
          this.ws = null;
        }
      }
    };

    ws.onclose = () => {
      if (!this.subscribedJobId) return;
      this.attemptReconnect();
    };

    ws.onerror = () => {
      // onclose will fire after onerror, reconnect happens there
    };
  }

  private attemptReconnect(): void {
    if (!this.subscribedJobId) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 16000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }
}

export const websocketService = new WebSocketService();

// Separate WebSocket connection for check-level subscriptions
// (does not interfere with the per-job subscription used by useRunCheck)

export interface CheckJobUpdate {
  jobId: string;
  status: JobStatus;
}

type CheckUpdateHandler = (update: CheckJobUpdate) => void;

class CheckWebSocketService {
  private ws: WebSocket | null = null;
  private subscribedCheckId: string | null = null;
  private handler: CheckUpdateHandler | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private getUrl(): string {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/ws`;
  }

  subscribe(checkHashId: string, handler: CheckUpdateHandler): void {
    // If already subscribed to the same check, skip
    if (this.subscribedCheckId === checkHashId && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.handler = handler;
      return;
    }
    this.unsubscribe();
    this.subscribedCheckId = checkHashId;
    this.handler = handler;
    this.reconnectAttempts = 0;
    this.connect();
  }

  unsubscribe(): void {
    this.subscribedCheckId = null;
    this.handler = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private connect(): void {
    if (!this.subscribedCheckId) return;

    const ws = new WebSocket(this.getUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      ws.send(JSON.stringify({ type: "subscribe-check", checkHashId: this.subscribedCheckId }));
    };

    ws.onmessage = (event) => {
      let msg: { type: string; jobId?: string; status?: JobStatus; checkHashId?: string };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === "job:update" && msg.checkHashId === this.subscribedCheckId && msg.jobId && msg.status && this.handler) {
        this.handler({ jobId: msg.jobId, status: msg.status });
      }
    };

    ws.onclose = () => {
      if (!this.subscribedCheckId) return;
      this.attemptReconnect();
    };

    ws.onerror = () => {
      // onclose will fire after onerror, reconnect happens there
    };
  }

  private attemptReconnect(): void {
    if (!this.subscribedCheckId) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 16000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }
}

export const checkWebSocketService = new CheckWebSocketService();
