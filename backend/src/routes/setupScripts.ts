import { Router, type Request, type Response } from "express";
import {
  createSetupScript,
  getAllSetupScripts,
  getSetupScriptByHashId,
  updateSetupScript,
  deleteSetupScript,
} from "../services/setupScriptRepository";
import type { CreateSetupScriptRequest } from "../types/check";

const router = Router();

// POST /api/setup-scripts — create a setup script
router.post("/setup-scripts", async (req: Request, res: Response) => {
  const { name, script, description } = req.body as CreateSetupScriptRequest;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }
  if (!script || typeof script !== "string") {
    res.status(400).json({ error: "script is required and must be a string" });
    return;
  }

  try {
    const setupScript = await createSetupScript(name, script, description);
    res.status(201).json({ hashId: setupScript.hashId, id: setupScript.id });
  } catch (err) {
    console.error("[setup-scripts] Failed to create setup script:", err);
    res.status(500).json({ error: "Failed to create setup script" });
  }
});

// GET /api/setup-scripts — list all setup scripts (summary, no script content)
router.get("/setup-scripts", async (_req: Request, res: Response) => {
  try {
    const scripts = await getAllSetupScripts();
    res.json(
      scripts.map((s) => ({
        hashId: s.hashId,
        id: s.id,
        name: s.name,
        description: s.description,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      })),
    );
  } catch (err) {
    console.error("[setup-scripts] Failed to list setup scripts:", err);
    res.status(500).json({ error: "Failed to list setup scripts" });
  }
});

// GET /api/setup-scripts/:hashId — get a single setup script with content
router.get("/setup-scripts/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const script = await getSetupScriptByHashId(hashId);
    if (!script) {
      res.status(404).json({ error: "Setup script not found" });
      return;
    }

    res.json({
      hashId: script.hashId,
      id: script.id,
      name: script.name,
      script: script.scriptContent,
      description: script.description,
      createdAt: script.createdAt.toISOString(),
      updatedAt: script.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error("[setup-scripts] Failed to get setup script:", err);
    res.status(500).json({ error: "Failed to get setup script" });
  }
});

// PUT /api/setup-scripts/:hashId — update a setup script
router.put("/setup-scripts/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;
  const { name, script, description } = req.body as CreateSetupScriptRequest;

  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required and must be a string" });
    return;
  }
  if (!script || typeof script !== "string") {
    res.status(400).json({ error: "script is required and must be a string" });
    return;
  }

  try {
    const updated = await updateSetupScript(hashId, name, script, description);
    if (!updated) {
      res.status(404).json({ error: "Setup script not found" });
      return;
    }
    res.json({ hashId: updated.hashId, id: updated.id });
  } catch (err) {
    console.error("[setup-scripts] Failed to update setup script:", err);
    res.status(500).json({ error: "Failed to update setup script" });
  }
});

// DELETE /api/setup-scripts/:hashId — delete a setup script
router.delete("/setup-scripts/:hashId", async (req: Request, res: Response) => {
  const hashId = req.params.hashId as string;

  try {
    const deleted = await deleteSetupScript(hashId);
    if (!deleted) {
      res.status(404).json({ error: "Setup script not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("[setup-scripts] Failed to delete setup script:", err);
    res.status(500).json({ error: "Failed to delete setup script" });
  }
});

export default router;
