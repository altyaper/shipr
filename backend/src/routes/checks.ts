import { Router, type Request, type Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { createJob, getJob } from "../services/jobStore";
import { executePlaywrightJob } from "../services/runner";
import type { Job } from "../types/job";

const router = Router();

// POST /api/run-check
router.post("/run-check", (req: Request, res: Response) => {
  const { script, environment } = req.body;

  if (!script || typeof script !== "string") {
    res.status(400).json({ error: "script is required and must be a string" });
    return;
  }

  const env = typeof environment === "string" ? environment : "production";
  const jobId = uuidv4();
  const now = new Date();

  const job: Job = {
    id: jobId,
    script,
    environment: env,
    status: "queued",
    logs: "",
    createdAt: now,
    updatedAt: now,
  };

  createJob(job);

  // Fire-and-forget execution
  setImmediate(() => executePlaywrightJob(jobId, script, env));

  res.status(201).json({ jobId });
});

// GET /api/job/:jobId
router.get("/job/:jobId", (req: Request, res: Response) => {
  const jobId = req.params.jobId as string;
  const job = getJob(jobId);

  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json({
    status: job.status,
    logs: job.logs || undefined,
    error: job.error || undefined,
  });
});

export default router;
