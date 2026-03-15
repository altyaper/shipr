import { EventEmitter } from "events";
import type { JobStatus } from "../types/job";

export interface JobUpdateEvent {
  jobId: string;
  status: JobStatus;
  logs: string;
  error?: string;
}

const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

export default jobEvents;
