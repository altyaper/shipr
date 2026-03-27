import { EventEmitter } from "events";
import type { JobStatus, PlaywrightTestReport } from "../types/job";

export interface JobUpdateEvent {
  jobId: string;
  status: JobStatus;
  logs: string;
  error?: string;
  report?: PlaywrightTestReport;
  checkHashId?: string;
}

const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

export default jobEvents;
