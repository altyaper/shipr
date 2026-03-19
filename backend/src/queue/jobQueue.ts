import { Queue, Worker } from "bullmq";
import { redisConfig } from "../config/redis";
import { executePlaywrightJobAsync } from "../services/runner";
import { getSetupScriptByHashId } from "../services/setupScriptRepository";
import { getCheckByHashId } from "../services/checkRepository";

const QUEUE_NAME = "playwright-jobs";

export const playwrightQueue = new Queue(QUEUE_NAME, {
  connection: redisConfig,
});

export const playwrightWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    const { jobId, script, environment, checkHashId } = job.data;

    // Look up setup script content if the check references one
    let setupScriptContent: string | undefined;
    if (checkHashId) {
      const check = await getCheckByHashId(checkHashId);
      if (check?.setupScriptHashId) {
        const setupScript = await getSetupScriptByHashId(check.setupScriptHashId);
        if (setupScript) {
          setupScriptContent = setupScript.scriptContent;
        }
      }
    }

    await executePlaywrightJobAsync(jobId, script, environment, checkHashId, setupScriptContent);
  },
  {
    connection: redisConfig,
    concurrency: 3,
  },
);

playwrightWorker.on("failed", (job, err) => {
  console.error(`[queue] Job ${job?.id} failed:`, err.message);
});

playwrightWorker.on("completed", (job) => {
  console.log(`[queue] Job ${job.id} completed`);
});

export async function addPlaywrightJob(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
): Promise<void> {
  await playwrightQueue.add(
    "run-check",
    { jobId, script, environment, checkHashId },
    { attempts: 1, removeOnComplete: 100, removeOnFail: 100 },
  );
}
