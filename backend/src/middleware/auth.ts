import { Request, Response, NextFunction } from "express";
import { User } from "../models";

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

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const user = req.user as InstanceType<typeof User>;
  if (!user.isEmailConfirmed) {
    res.status(403).json({ error: "Email confirmation required" });
    return;
  }

  next();
}
