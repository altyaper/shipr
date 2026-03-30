import { Router, type Request, type Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { createJob, getJob } from "../services/jobStore";
import { addPlaywrightJob, addProjectJob } from "../queue/jobQueue";
import { createCheck, updateCheck, updateCheckAlertChannels, bulkUpdateAlertChannel, deleteCheck, getAllChecks, getCheckByHashId, getRecentRunsByCheckIds, getCheckRunById, getEvents, getEventByHashId, getCheckRuns, getCheckLoadingMetrics, getCheckErrorCounts, getCheckTestErrorGroups, getTestErrorGroupsByCheck, archiveTestErrorGroup, deleteTestErrorGroup, createCheckGroup, getAllCheckGroups, deleteCheckGroup, moveCheckToGroup, getGroupIdToHashIdMap, setCheckActive } from "../services/checkRepository";
import { sendTestEmail } from "../services/emailService";
import { validateScript } from "../services/scriptValidator";
import type { Job } from "../types/job";
import type { CreateCheckRequest } from "../types/check";

const router = Router();

// POST /api/run-check
router.post("/run-check", async (req: Request, res: Response) => {
  const { script, environment, checkHashId, envVars } = req.body;

  if (!script || typeof script !== "string") {
    res.status(400).json({ error: "script is required and must be a string" });
    return;
  }

  const validation = validateScript(script);
  if (!validation.valid) {
    res.status(400).json({ error: "Script has syntax errors", syntaxErrors: validation.errors });
    return;
  }

  const env = typeof environment === "string" ? environment : "production";
  const hashId = typeof checkHashId === "string" ? checkHashId : undefined;
  const cliEnvVars: Record<string, string> = {};
  if (envVars && typeof envVars === "object" && !Array.isArray(envVars)) {
    for (const [k, v] of Object.entries(envVars)) {
      if (typeof v === "string") cliEnvVars[k] = v;
    }
  }
  const jobId = uuidv4();
  const now = new Date();

  const job: Job = {
    id: jobId,
    script,
    environment: env,
    status: "queued",
    logs: "",
    checkHashId: hashId,
    createdAt: now,
    updatedAt: now,
  };

  createJob(job);

  await addPlaywrightJob(jobId, script, env, hashId, cliEnvVars);

  res.status(201).json({ jobId });
});

// POST /api/run-project — run a check using an uploaded project tarball
router.post("/run-project", async (req: Request, res: Response) => {
  const { suite, command, environment, checkHashId, envVars } = req.body;

  if (!suite || typeof suite !== "string") {
    res.status(400).json({ error: "suite is required and must be a string" });
    return;
  }

  const env = typeof environment === "string" ? environment : "production";
  const hashId = typeof checkHashId === "string" ? checkHashId : undefined;
  const cmd = typeof command === "string" ? command : undefined;
  const cliEnvVars: Record<string, string> = {};
  if (envVars && typeof envVars === "object" && !Array.isArray(envVars)) {
    for (const [k, v] of Object.entries(envVars)) {
      if (typeof v === "string") cliEnvVars[k] = v;
    }
  }

  const jobId = uuidv4();
  const now = new Date();

  const job: Job = {
    id: jobId,
    script: `[project: suite=${suite}]`,
    environment: env,
    status: "queued",
    logs: "",
    checkHashId: hashId,
    createdAt: now,
    updatedAt: now,
  };

  createJob(job);

  await addProjectJob(jobId, suite, env, req.user!.id, hashId, cliEnvVars, cmd);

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
    report: job.report || undefined,
  });
});

// GET /api/events — list recent check run events
router.get("/events", async (req: Request, res: Response) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const events = await getEvents(limit, offset, req.user!.id);
    res.json(
      events.map((e) => ({
        id: e.id,
        hashId: e.hashId,
        checkHashId: e.checkHashId,
        checkName: e.checkName,
        checkEnvironment: e.checkEnvironment,
        status: e.status,
        durationMs: e.durationMs,
        logs: e.logs,
        degradationReasons: e.degradationReasons,
        retryCount: e.retryCount,
        createdAt: e.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("[events] Failed to list events:", err);
    res.status(500).json({ error: "Failed to list events" });
  }
});

// GET /api/events/:hashId — retrieve a single event by its hash ID
router.get("/events/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const event = await getEventByHashId(hashId, req.user!.id);
    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }

    res.json({
      id: event.id,
      hashId: event.hashId,
      checkHashId: event.checkHashId,
      checkName: event.checkName,
      checkEnvironment: event.checkEnvironment,
      status: event.status,
      durationMs: event.durationMs,
      logs: event.logs,
      report: event.report,
      consoleLogs: event.consoleLogs,
      networkLogs: event.networkLogs,
      navigations: event.navigations,
      degradationReasons: event.degradationReasons,
      retryCount: event.retryCount,
      createdAt: event.createdAt.toISOString(),
    });
  } catch (err) {
    console.error("[events] Failed to get event:", err);
    res.status(500).json({ error: "Failed to get event" });
  }
});

// POST /api/checks — save a check
router.post("/checks", async (req: Request, res: Response) => {
  const { name, script, suite, command, executionMode, environment, scheduleInterval, alertPolicy, alertConfig, alertChannelIds, degradationThresholds, tags } = req.body as CreateCheckRequest;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }

  const mode = executionMode === "project" ? "project" : "script";
  if (mode === "script" && (!script || typeof script !== "string")) {
    res.status(400).json({ error: "script is required and must be a string" });
    return;
  }

  const env = typeof environment === "string" ? environment : "production";
  const scriptContent = script || "";

  try {
    const check = await createCheck(name, scriptContent, env, scheduleInterval, alertPolicy, alertConfig, tags, alertChannelIds, degradationThresholds, req.user!.id, suite, mode, command);
    res.status(201).json({ hashId: check.hashId, id: check.id });
  } catch (err) {
    console.error("[checks] Failed to save check:", err);
    res.status(500).json({ error: "Failed to save check" });
  }
});

// PUT /api/checks/:hashId — update an existing check
router.put("/checks/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const { name, script, suite, command, executionMode, environment, scheduleInterval, alertPolicy, alertConfig, alertChannelIds, degradationThresholds, tags } = req.body as CreateCheckRequest;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }

  const mode = executionMode === "project" ? "project" : "script";
  if (mode === "script" && (!script || typeof script !== "string")) {
    res.status(400).json({ error: "script is required and must be a string" });
    return;
  }

  const env = typeof environment === "string" ? environment : "production";
  const scriptContent = script || "";

  try {
    const check = await updateCheck(hashId, name, scriptContent, env, scheduleInterval, alertPolicy, alertConfig, tags, alertChannelIds, degradationThresholds, req.user!.id, suite, mode, command);
    if (!check) {
      res.status(404).json({ error: "Check not found" });
      return;
    }
    res.json({ hashId: check.hashId, id: check.id });
  } catch (err) {
    console.error("[checks] Failed to update check:", err);
    res.status(500).json({ error: "Failed to update check" });
  }
});

// PATCH /api/checks/:hashId/alert-channels — update only alertChannelIds
router.patch("/checks/:hashId/alert-channels", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const { alertChannelIds } = req.body;

  if (!Array.isArray(alertChannelIds)) {
    res.status(400).json({ error: "alertChannelIds must be an array of strings" });
    return;
  }

  try {
    const check = await updateCheckAlertChannels(hashId, alertChannelIds, req.user!.id);
    if (!check) {
      res.status(404).json({ error: "Check not found" });
      return;
    }
    res.json({ hashId: check.hashId, alertChannelIds: check.alertChannelIds });
  } catch (err) {
    console.error("[checks] Failed to update alert channels:", err);
    res.status(500).json({ error: "Failed to update alert channels" });
  }
});

// POST /api/checks/bulk-alert-channel — add or remove a channel from multiple checks
router.post("/checks/bulk-alert-channel", async (req: Request, res: Response) => {
  const { checkHashIds, channelId, action } = req.body;

  if (!Array.isArray(checkHashIds) || checkHashIds.length === 0) {
    res.status(400).json({ error: "checkHashIds must be a non-empty array" });
    return;
  }
  if (typeof channelId !== "string" || !channelId) {
    res.status(400).json({ error: "channelId is required" });
    return;
  }
  if (action !== "add" && action !== "remove") {
    res.status(400).json({ error: "action must be 'add' or 'remove'" });
    return;
  }

  try {
    await bulkUpdateAlertChannel(checkHashIds, channelId, action, req.user!.id);
    res.json({ ok: true });
  } catch (err) {
    console.error("[checks] Failed to bulk update alert channel:", err);
    res.status(500).json({ error: "Failed to bulk update alert channel" });
  }
});

// DELETE /api/checks/:hashId — delete a check and its runs
router.delete("/checks/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const deleted = await deleteCheck(hashId, req.user!.id);
    if (!deleted) {
      res.status(404).json({ error: "Check not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("[checks] Failed to delete check:", err);
    res.status(500).json({ error: "Failed to delete check" });
  }
});

// GET /api/checks — list all saved checks
router.get("/checks", async (req: Request, res: Response) => {
  try {
    const checks = await getAllChecks(req.user!.id);
    const hashIds = checks.map((c) => c.hashId);
    const [recentRunsMap, groupIdMap] = await Promise.all([
      getRecentRunsByCheckIds(hashIds),
      getGroupIdToHashIdMap(req.user!.id),
    ]);

    res.json(
      checks.map((c) => ({
        hashId: c.hashId,
        id: c.id,
        name: c.name,
        environment: c.environment,
        previousRunStatus: c.previousRunStatus,
        scheduleInterval: c.scheduleInterval,
        alertChannelIds: c.alertChannelIds,
        degradationThresholds: c.degradationThresholds,
        suite: c.suite,
        command: c.command,
        executionMode: c.executionMode,
        isActive: c.isActive,
        groupHashId: c.groupId != null ? (groupIdMap.get(c.groupId) ?? null) : null,
        hasScript: !!c.scriptContent,
        tags: c.tags,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        recentRuns: (recentRunsMap.get(c.hashId) ?? []).map((r) => ({
          id: r.id,
          status: r.status,
          durationMs: r.durationMs,
          createdAt: r.createdAt.toISOString(),
        })),
      })),
    );
  } catch (err) {
    console.error("[checks] Failed to list checks:", err);
    res.status(500).json({ error: "Failed to list checks" });
  }
});

// GET /api/checks/:hashId/runs — list runs within a time window
router.get("/checks/:hashId/runs", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    let since: Date;
    let until: Date | undefined;

    if (req.query.start && req.query.end) {
      since = new Date(req.query.start as string);
      until = new Date(req.query.end as string);
      if (isNaN(since.getTime()) || isNaN(until.getTime())) {
        res.status(400).json({ error: "Invalid start or end date" });
        return;
      }
    } else {
      const period = (req.query.period as string) || "24h";
      const periodMs: Record<string, number> = {
        "1h": 60 * 60 * 1000,
        "3h": 3 * 60 * 60 * 1000,
        "24h": 24 * 60 * 60 * 1000,
        "7d": 7 * 24 * 60 * 60 * 1000,
        "30d": 30 * 24 * 60 * 60 * 1000,
      };
      const ms = periodMs[period];
      if (!ms) {
        res.status(400).json({ error: "Invalid period. Use 1h, 3h, 24h, 7d, or 30d" });
        return;
      }
      since = new Date(Date.now() - ms);
    }

    const runs = await getCheckRuns(hashId, since, until);
    res.json(
      runs.map((r) => ({
        hashId: r.hashId,
        status: r.status,
        durationMs: r.durationMs,
        retryCount: r.retryCount,
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("[checks] Failed to get check runs:", err);
    res.status(500).json({ error: "Failed to get check runs" });
  }
});

// GET /api/checks/:hashId/loading — Web Vitals from first navigation per run
router.get("/checks/:hashId/loading", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    let since: Date;
    let until: Date | undefined;

    if (req.query.start && req.query.end) {
      since = new Date(req.query.start as string);
      until = new Date(req.query.end as string);
      if (isNaN(since.getTime()) || isNaN(until.getTime())) {
        res.status(400).json({ error: "Invalid start or end date" });
        return;
      }
    } else {
      // Default to 3 days
      since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    }

    const rows = await getCheckLoadingMetrics(hashId, since, until);
    res.json(
      rows.map((r) => ({
        hashId: r.hashId,
        createdAt: r.createdAt.toISOString(),
        ttfbMs: r.ttfbMs,
        fcpMs: r.fcpMs,
        lcpMs: r.lcpMs,
        domContentLoadedMs: r.domContentLoadedMs,
        loadedMs: r.loadedMs,
      })),
    );
  } catch (err) {
    console.error("[checks] Failed to get loading metrics:", err);
    res.status(500).json({ error: "Failed to get loading metrics" });
  }
});

// GET /api/checks/:hashId/errors — error counts per run
router.get("/checks/:hashId/errors", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    let since: Date;
    let until: Date | undefined;

    if (req.query.start && req.query.end) {
      since = new Date(req.query.start as string);
      until = new Date(req.query.end as string);
      if (isNaN(since.getTime()) || isNaN(until.getTime())) {
        res.status(400).json({ error: "Invalid start or end date" });
        return;
      }
    } else {
      since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    }

    const rows = await getCheckErrorCounts(hashId, since, until);
    res.json(
      rows.map((r) => ({
        hashId: r.hashId,
        createdAt: r.createdAt.toISOString(),
        consoleErrors: r.consoleErrors,
        networkErrors: r.networkErrors,
        scriptErrors: r.scriptErrors,
        documentErrors: r.documentErrors,
      })),
    );
  } catch (err) {
    console.error("[checks] Failed to get error counts:", err);
    res.status(500).json({ error: "Failed to get error counts" });
  }
});

// GET /api/checks/:hashId/test-errors — test error groups from Playwright reports
router.get("/checks/:hashId/test-errors", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    let since: Date;
    let until: Date | undefined;

    if (req.query.start && req.query.end) {
      since = new Date(req.query.start as string);
      until = new Date(req.query.end as string);
      if (isNaN(since.getTime()) || isNaN(until.getTime())) {
        res.status(400).json({ error: "Invalid start or end date" });
        return;
      }
    } else {
      since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    }

    const rows = await getCheckTestErrorGroups(hashId, since, until);
    res.json(
      rows.map((r) => ({
        message: r.message,
        count: r.count,
        firstSeen: r.firstSeen.toISOString(),
        lastSeen: r.lastSeen.toISOString(),
        testNames: r.testNames,
      })),
    );
  } catch (err) {
    console.error("[checks] Failed to get test error groups:", err);
    res.status(500).json({ error: "Failed to get test error groups" });
  }
});

// GET /api/checks/:hashId/test-error-groups — active materialized error groups
router.get("/checks/:hashId/test-error-groups", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const rows = await getTestErrorGroupsByCheck(hashId);
    res.json(
      rows.map((r) => ({
        hashId: r.hashId,
        checkHashId: r.checkHashId,
        message: r.message,
        firstSeen: r.firstSeen.toISOString(),
        lastSeen: r.lastSeen.toISOString(),
        eventCount: r.eventCount,
        errorCategory: r.errorCategory,
        status: r.status,
      })),
    );
  } catch (err) {
    console.error("[checks] Failed to get test error groups:", err);
    res.status(500).json({ error: "Failed to get test error groups" });
  }
});

// PATCH /api/checks/:hashId/test-error-groups/:groupHashId/archive — archive an error group
router.patch("/checks/:hashId/test-error-groups/:groupHashId/archive", async (req: Request, res: Response) => {
  const groupHashId = req.params.groupHashId as string;

  try {
    const ok = await archiveTestErrorGroup(groupHashId);
    if (!ok) {
      res.status(404).json({ error: "Error group not found" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[checks] Failed to archive test error group:", err);
    res.status(500).json({ error: "Failed to archive test error group" });
  }
});

// DELETE /api/checks/:hashId/test-error-groups/:groupHashId — delete an error group
router.delete("/checks/:hashId/test-error-groups/:groupHashId", async (req: Request, res: Response) => {
  const groupHashId = req.params.groupHashId as string;

  try {
    await deleteTestErrorGroup(groupHashId);
    res.status(204).end();
  } catch (err) {
    console.error("[checks] Failed to delete test error group:", err);
    res.status(500).json({ error: "Failed to delete test error group" });
  }
});

// GET /api/checks/:hashId/runs/:runId — retrieve a single run's full event data
router.get("/checks/:hashId/runs/:runId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const runIdNum = Number(req.params.runId);

  if (!Number.isInteger(runIdNum) || runIdNum <= 0) {
    res.status(400).json({ error: "Invalid run ID" });
    return;
  }

  try {
    const check = await getCheckByHashId(hashId, req.user!.id);
    if (!check) {
      res.status(404).json({ error: "Check not found" });
      return;
    }

    const run = await getCheckRunById(runIdNum);
    if (!run || run.checkHashId !== hashId) {
      res.status(404).json({ error: "Run not found" });
      return;
    }

    res.json({
      id: run.id,
      checkHashId: run.checkHashId,
      status: run.status,
      durationMs: run.durationMs,
      logs: run.logs,
      report: run.report,
      createdAt: run.createdAt,
    });
  } catch (err) {
    console.error("[checks] Failed to get check run:", err);
    res.status(500).json({ error: "Failed to get check run" });
  }
});

// GET /api/checks/:hashId — retrieve a saved check
router.get("/checks/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const check = await getCheckByHashId(hashId, req.user!.id);
    if (!check) {
      res.status(404).json({ error: "Check not found" });
      return;
    }

    res.json({
      hashId: check.hashId,
      id: check.id,
      name: check.name,
      script: check.scriptContent,
      environment: check.environment,
      previousRunStatus: check.previousRunStatus,
      scheduleInterval: check.scheduleInterval,
      alertPolicy: check.alertPolicy,
      alertConfig: check.alertConfig,
      alertChannelIds: check.alertChannelIds,
      degradationThresholds: check.degradationThresholds,
      suite: check.suite,
      executionMode: check.executionMode,
      tags: check.tags,
      createdAt: check.createdAt.toISOString(),
      updatedAt: check.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[checks] Failed to get check:", err);
    res.status(500).json({ error: "Failed to get check" });
  }
});

// POST /api/test-email — send a test email to verify configuration (dev only)
router.post("/test-email", async (req: Request, res: Response) => {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const { to } = req.body;

  if (!to || typeof to !== "string") {
    res.status(400).json({ error: "to is required and must be an email address" });
    return;
  }

  try {
    await sendTestEmail(to);
    res.json({ ok: true, message: `Test email sent to ${to}` });
  } catch (err: any) {
    console.error("[test-email] Failed:", err);
    res.status(500).json({ error: err.message || "Failed to send test email" });
  }
});

// --- Check Groups ---

// GET /api/check-groups — list all groups for user
router.get("/check-groups", async (req: Request, res: Response) => {
  try {
    const groups = await getAllCheckGroups(req.user!.id);
    res.json(groups.map((g) => ({
      hashId: g.hashId,
      name: g.name,
      createdAt: g.createdAt.toISOString(),
    })));
  } catch (err) {
    console.error("[check-groups] Failed to list groups:", err);
    res.status(500).json({ error: "Failed to list groups" });
  }
});

// POST /api/check-groups — create a group
router.post("/check-groups", async (req: Request, res: Response) => {
  const { name } = req.body;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }

  try {
    const group = await createCheckGroup(name.trim(), req.user!.id);
    res.status(201).json({
      hashId: group.hashId,
      name: group.name,
      createdAt: group.createdAt.toISOString(),
    });
  } catch (err) {
    console.error("[check-groups] Failed to create group:", err);
    res.status(500).json({ error: "Failed to create group" });
  }
});

// DELETE /api/check-groups/:hashId — delete a group (ungroups its checks)
router.delete("/check-groups/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const deleted = await deleteCheckGroup(hashId, req.user!.id);
    if (!deleted) {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("[check-groups] Failed to delete group:", err);
    res.status(500).json({ error: "Failed to delete group" });
  }
});

// PATCH /api/checks/:hashId/active — activate or deactivate a check
router.patch("/checks/:hashId/active", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const { isActive } = req.body;

  if (typeof isActive !== "boolean") {
    res.status(400).json({ error: "isActive must be a boolean" });
    return;
  }

  try {
    const ok = await setCheckActive(hashId, isActive, req.user!.id);
    if (!ok) {
      res.status(404).json({ error: "Check not found" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[checks] Failed to update check active state:", err);
    res.status(500).json({ error: "Failed to update check active state" });
  }
});

// PATCH /api/checks/:hashId/group — move check to a group (or ungroup)
router.patch("/checks/:hashId/group", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const { groupHashId } = req.body;

  if (groupHashId !== null && typeof groupHashId !== "string") {
    res.status(400).json({ error: "groupHashId must be a string or null" });
    return;
  }

  try {
    const ok = await moveCheckToGroup(hashId, groupHashId ?? null, req.user!.id);
    if (!ok) {
      res.status(404).json({ error: "Check or group not found" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[checks] Failed to move check to group:", err);
    res.status(500).json({ error: "Failed to move check to group" });
  }
});

export default router;
