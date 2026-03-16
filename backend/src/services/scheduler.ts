import { v4 as uuidv4 } from "uuid";
import { getChecksDueForInterval, markChecksScheduled } from "./checkRepository";
import { createJob } from "./jobStore";
import { addPlaywrightJob } from "../queue/jobQueue";
import type { Job } from "../types/job";

const INTERVAL_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440];

const timers: NodeJS.Timeout[] = [];

async function processInterval(intervalMinutes: number): Promise<void> {
  try {
    const checks = await getChecksDueForInterval(intervalMinutes);
    if (checks.length === 0) return;

    const enqueuedHashIds: string[] = [];

    for (const check of checks) {
      try {
        const jobId = uuidv4();
        const now = new Date();

        const job: Job = {
          id: jobId,
          script: check.scriptContent,
          environment: check.environment,
          status: "queued",
          logs: "",
          createdAt: now,
          updatedAt: now,
        };

        createJob(job);
        await addPlaywrightJob(jobId, check.scriptContent, check.environment, check.hashId);
        enqueuedHashIds.push(check.hashId);

        console.log(`[scheduler] Enqueued check ${check.hashId} (${check.name}) for ${intervalMinutes}m interval`);
      } catch (err) {
        console.error(`[scheduler] Failed to enqueue check ${check.hashId}:`, (err as Error).message);
      }
    }

    if (enqueuedHashIds.length > 0) {
      await markChecksScheduled(enqueuedHashIds);
    }
  } catch (err) {
    console.error(`[scheduler] Error processing ${intervalMinutes}m interval:`, (err as Error).message);
  }
}

export function startSchedulers(): void {
  console.log("[scheduler] Starting schedulers...");

  for (const intervalMinutes of INTERVAL_STEPS) {
    // Run first tick immediately
    processInterval(intervalMinutes);

    const timer = setInterval(
      () => processInterval(intervalMinutes),
      intervalMinutes * 60 * 1000,
    );

    timers.push(timer);
  }

  console.log(`[scheduler] All ${INTERVAL_STEPS.length} schedulers started`);
}

export function stopSchedulers(): void {
  console.log("[scheduler] Stopping schedulers...");
  for (const timer of timers) {
    clearInterval(timer);
  }
  timers.length = 0;
  console.log("[scheduler] All schedulers stopped");
}
