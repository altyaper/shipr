import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });
import http from "http";
import express from "express";
import cors from "cors";
import { sessionMiddleware } from "./config/session";
import passport, { initGoogleStrategy, initGitHubStrategy } from "./config/passport";
import checksRouter from "./routes/checks";
import alertChannelsRouter from "./routes/alertChannels";
import envVariablesRouter from "./routes/envVariables";
import { heartbeatsRouter, pingRouter } from "./routes/heartbeats";
import authRouter from "./routes/auth";
import apiKeysRouter from "./routes/apiKeys";
import projectsRouter from "./routes/projects";
import ingestRouter from "./routes/ingest";
import { requireAuth } from "./middleware/auth";
import { testConnection } from "./config/database";
import { testRedisConnection } from "./config/redis";
import { setupWebSocketServer } from "./websocket/server";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
// Side-effect import: starts the BullMQ worker
import { playwrightQueue, projectQueue } from "./queue/jobQueue";
import { startSchedulers, stopSchedulers } from "./services/scheduler";
import { startHeartbeatMonitor, stopHeartbeatMonitor } from "./services/heartbeatMonitor";

initGoogleStrategy();
initGitHubStrategy();

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

// Public routes
app.use("/api/auth", authRouter);
app.use(pingRouter);
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// API keys (requires session auth, not API key auth)
app.use("/api/auth/api-keys", requireAuth, apiKeysRouter);

// Protected routes
app.use("/api", requireAuth, checksRouter);
app.use("/api", requireAuth, alertChannelsRouter);
app.use("/api", requireAuth, envVariablesRouter);
app.use("/api", requireAuth, heartbeatsRouter);
app.use("/api/project", requireAuth, projectsRouter);
app.use("/api", requireAuth, ingestRouter);

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");
createBullBoard({
  queues: [new BullMQAdapter(playwrightQueue), new BullMQAdapter(projectQueue)],
  serverAdapter,
});
app.use("/admin/queues", serverAdapter.getRouter());

setupWebSocketServer(httpServer);

async function start() {
  let dbConnected = false;
  let redisConnected = false;

  try {
    await testConnection();
    console.log("[Shipr] Database connected");
    dbConnected = true;
  } catch (err) {
    console.warn(
      "[Shipr] Database not available, check persistence will be disabled:",
      (err as Error).message,
    );
  }

  try {
    await testRedisConnection();
    console.log("[Shipr] Redis connected");
    redisConnected = true;
  } catch (err) {
    console.error("[Shipr] Redis not available:", (err as Error).message);
  }

  if (dbConnected && redisConnected) {
    startSchedulers();
  } else {
    console.warn("[Shipr] Schedulers not started (requires both DB and Redis)");
  }

  if (dbConnected) {
    startHeartbeatMonitor();
  }

  httpServer.listen(PORT, () => {
    console.log(`[Shipr] Backend running on http://localhost:${PORT}`);
  });
}

function shutdown() {
  console.log("[Shipr] Shutting down...");
  stopSchedulers();
  stopHeartbeatMonitor();
  httpServer.close(() => {
    console.log("[Shipr] Server closed");
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

start();
