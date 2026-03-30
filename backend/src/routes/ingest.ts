import { Router, type Request, type Response } from "express";
import {
  createCheck,
  createCheckGroup,
  recordCheckRun,
  updateRunStatus,
} from "../services/checkRepository";
import { evaluateAlert } from "../services/alertService";
import { Check as CheckModel, CheckGroup as CheckGroupModel } from "../models";
import type { PlaywrightTestReport, ConsoleEntry, NetworkEntry, NavigationEntry } from "../types/job";

const router = Router();

/**
 * Find a check group by name for a given user, or create one.
 * Returns the internal numeric id (for setting groupId on checks).
 */
async function findOrCreateGroup(
  name: string,
  userId: number,
): Promise<number> {
  const existing = await CheckGroupModel.findOne({
    where: { name, userId },
    attributes: ["id"],
  });
  if (existing) return existing.id;

  const group = await createCheckGroup(name, userId);
  const created = await CheckGroupModel.findOne({
    where: { hashId: group.hashId },
    attributes: ["id"],
  });
  return created!.id;
}

/**
 * Find a check by name for a given user, or create one.
 * Optionally assigns it to a group.
 */
async function findOrCreateCheck(
  checkName: string,
  userId: number,
  groupId?: number,
): Promise<string> {
  const existing = await CheckModel.findOne({
    where: { name: checkName, userId },
    attributes: ["hashId", "groupId"],
  });

  if (existing) {
    // Update group assignment if it changed
    if (groupId !== undefined && existing.groupId !== groupId) {
      existing.groupId = groupId;
      await existing.save();
    }
    return existing.hashId;
  }

  const check = await createCheck(
    checkName,
    "",
    "production",
    null,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    userId,
    undefined,
    "script",
  );

  if (groupId !== undefined) {
    await CheckModel.update({ groupId }, { where: { hashId: check.hashId } });
  }

  return check.hashId;
}

interface IngestResult {
  checkName: string;
  groupName?: string;
  status: string;
  durationMs: number;
  report: PlaywrightTestReport;
  consoleLogs?: ConsoleEntry[];
  networkLogs?: NetworkEntry[];
  navigations?: NavigationEntry[];
}

// POST /api/ingest — accept external Playwright reports
router.post("/ingest", async (req: Request, res: Response) => {
  const { results } = req.body;

  if (!Array.isArray(results) || results.length === 0) {
    res.status(400).json({ error: "results is required and must be a non-empty array" });
    return;
  }

  const userId = req.user!.id;
  const ingested: Array<{ checkName: string; status: string }> = [];

  try {
    // Cache group lookups within this request
    const groupCache = new Map<string, number>();

    for (const entry of results as IngestResult[]) {
      if (!entry.checkName || typeof entry.checkName !== "string") continue;
      if (!entry.report || typeof entry.report !== "object") continue;
      if (typeof entry.durationMs !== "number") continue;

      // Resolve group
      let groupId: number | undefined;
      if (entry.groupName && typeof entry.groupName === "string") {
        if (groupCache.has(entry.groupName)) {
          groupId = groupCache.get(entry.groupName);
        } else {
          groupId = await findOrCreateGroup(entry.groupName, userId);
          groupCache.set(entry.groupName, groupId);
        }
      }

      const checkHashId = await findOrCreateCheck(entry.checkName, userId, groupId);
      const status = entry.status === "failed" ? "failed" : "healthy";

      await recordCheckRun(
        checkHashId,
        status,
        entry.durationMs,
        undefined,
        entry.report,
        entry.consoleLogs,
        entry.networkLogs,
        entry.navigations,
        undefined,
        0,
      );

      updateRunStatus(checkHashId, status).catch((err) =>
        console.error("[ingest] Failed to update check run status:", err),
      );
      evaluateAlert(checkHashId).catch((err) =>
        console.error("[ingest] Failed to evaluate alert:", err),
      );

      ingested.push({ checkName: entry.checkName, status });
    }

    res.status(201).json({ ok: true, ingested });
  } catch (err) {
    console.error("[ingest] Failed to ingest report:", err);
    res.status(500).json({ error: "Failed to ingest report" });
  }
});

export default router;
