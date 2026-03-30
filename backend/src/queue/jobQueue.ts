import { Queue, Worker } from "bullmq";
import { redisConfig } from "../config/redis";
import { executePlaywrightJobAsync } from "../services/runner";
import { executeProjectJobAsync } from "../services/projectRunner";

const QUEUE_NAME = "playwright-jobs";
const PROJECT_QUEUE_NAME = "project-jobs";

export const playwrightQueue = new Queue(QUEUE_NAME, {
  connection: redisConfig,
});

export const projectQueue = new Queue(PROJECT_QUEUE_NAME, {
  connection: redisConfig,
});

export const playwrightWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    const { jobId, script, environment, checkHashId, cliEnvVars } = job.data;
    await executePlaywrightJobAsync(jobId, script, environment, checkHashId, cliEnvVars);
  },
  {
    connection: redisConfig,
    concurrency: 3,
  },
);

export const projectWorker = new Worker(
  PROJECT_QUEUE_NAME,
  async (job) => {
    const { jobId, suite, environment, userId, checkHashId, cliEnvVars, command } = job.data;
    await executeProjectJobAsync(jobId, suite, environment, userId, checkHashId, cliEnvVars, command);
  },
  {
    connection: redisConfig,
    concurrency: 2,
  },
);

playwrightWorker.on("failed", (job, err) => {
  console.error(`[queue] Job ${job?.id} failed:`, err.message);
});

playwrightWorker.on("completed", (job) => {
  console.log(`[queue] Job ${job.id} completed`);
});

projectWorker.on("failed", (job, err) => {
  console.error(`[queue] Project job ${job?.id} failed:`, err.message);
});

projectWorker.on("completed", (job) => {
  console.log(`[queue] Project job ${job.id} completed`);
});

export async function addPlaywrightJob(
  jobId: string,
  script: string,
  environment: string,
  checkHashId?: string,
  cliEnvVars?: Record<string, string>,
): Promise<void> {
  await playwrightQueue.add(
    "run-check",
    { jobId, script, environment, checkHashId, cliEnvVars },
    { attempts: 1, removeOnComplete: 100, removeOnFail: 100 },
  );
}

export async function addProjectJob(
  jobId: string,
  suite: string,
  environment: string,
  userId: number,
  checkHashId?: string,
  cliEnvVars?: Record<string, string>,
  command?: string,
): Promise<void> {
  await projectQueue.add(
    "run-project",
    { jobId, suite, environment, userId, checkHashId, cliEnvVars, command },
    { attempts: 1, removeOnComplete: 100, removeOnFail: 100 },
  );
}
