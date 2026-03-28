import session from "express-session";
import { RedisStore } from "connect-redis";
import redisConnection from "./redis";

export const sessionMiddleware = session({
  store: new RedisStore({ client: redisConnection as any }),
  secret: process.env.SESSION_SECRET || "dev-secret-change-in-production",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    sameSite: "lax",
  },
});
