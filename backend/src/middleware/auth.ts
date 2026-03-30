import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import { User, ApiKey } from "../models";

declare global {
  namespace Express {
    interface User {
      id: number;
      hashId: string;
      email: string;
      isEmailConfirmed: boolean;
    }
  }
}

async function authenticateApiKey(req: Request): Promise<boolean> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return false;

  const token = authHeader.slice(7);
  const prefix = token.slice(0, 8);

  const candidates = await ApiKey.findAll({ where: { keyPrefix: prefix } });
  for (const candidate of candidates) {
    const match = await bcrypt.compare(token, candidate.keyHash);
    if (match) {
      const user = await User.findByPk(candidate.userId);
      if (user) {
        req.user = user as any;
        return true;
      }
    }
  }

  return false;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (req.isAuthenticated()) {
    const user = req.user as InstanceType<typeof User>;
    if (!user.isEmailConfirmed) {
      res.status(403).json({ error: "Email confirmation required" });
      return;
    }
    next();
    return;
  }

  // Try API key auth
  authenticateApiKey(req)
    .then((authenticated) => {
      if (authenticated) {
        next();
      } else {
        res.status(401).json({ error: "Authentication required" });
      }
    })
    .catch(() => {
      res.status(401).json({ error: "Authentication required" });
    });
}
