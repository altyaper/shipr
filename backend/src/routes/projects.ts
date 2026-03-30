import { Router, Request, Response } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";

const router = Router();

const PROJECTS_DIR = path.resolve(
  process.env.PROJECTS_DIR || path.join(__dirname, "../../data/projects")
);
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

const upload = multer({
  limits: { fileSize: MAX_FILE_SIZE },
  storage: multer.memoryStorage(),
});

// POST /api/project/upload
router.post("/upload", upload.single("project"), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded. Send a tarball as 'project' field." });
      return;
    }

    const userId = req.user!.id;
    const userDir = path.join(PROJECTS_DIR, String(userId));

    // Ensure directory exists
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }

    // Content hash for deduplication
    const hash = crypto.createHash("sha256").update(req.file.buffer).digest("hex").slice(0, 16);
    const filename = `project-${hash}.tar.gz`;
    const filePath = path.join(userDir, filename);

    // Remove old tarballs for this user (keep only latest)
    const existing = fs.readdirSync(userDir).filter((f) => f.endsWith(".tar.gz"));
    for (const old of existing) {
      if (old !== filename) {
        fs.unlinkSync(path.join(userDir, old));
      }
    }

    // Write the tarball
    fs.writeFileSync(filePath, req.file.buffer);

    const sizeMB = (req.file.size / (1024 * 1024)).toFixed(1);

    res.status(200).json({
      projectId: hash,
      size: `${sizeMB} MB`,
      filename,
    });
  } catch (err) {
    console.error("[projects] Upload error:", err);
    res.status(500).json({ error: "Failed to upload project" });
  }
});

// GET /api/project/latest — get info about the latest uploaded project
router.get("/latest", (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const userDir = path.join(PROJECTS_DIR, String(userId));

    if (!fs.existsSync(userDir)) {
      res.status(404).json({ error: "No project uploaded" });
      return;
    }

    const tarballs = fs.readdirSync(userDir).filter((f) => f.endsWith(".tar.gz"));
    if (tarballs.length === 0) {
      res.status(404).json({ error: "No project uploaded" });
      return;
    }

    const filename = tarballs[0];
    const filePath = path.join(userDir, filename);
    const stats = fs.statSync(filePath);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(1);

    res.json({
      filename,
      size: `${sizeMB} MB`,
      uploadedAt: stats.mtime.toISOString(),
    });
  } catch (err) {
    console.error("[projects] Latest error:", err);
    res.status(500).json({ error: "Failed to get project info" });
  }
});

export default router;

export function getProjectTarballPath(userId: number): string | null {
  const userDir = path.join(PROJECTS_DIR, String(userId));
  if (!fs.existsSync(userDir)) return null;

  const tarballs = fs.readdirSync(userDir).filter((f) => f.endsWith(".tar.gz"));
  if (tarballs.length === 0) return null;

  return path.join(userDir, tarballs[0]);
}
