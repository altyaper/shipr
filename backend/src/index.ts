import http from "http";
import express from "express";
import cors from "cors";
import checksRouter from "./routes/checks";
import { testConnection } from "./config/database";
import { testRedisConnection } from "./config/redis";
import { setupWebSocketServer } from "./websocket/server";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
// Side-effect import: starts the BullMQ worker
import { playwrightQueue } from "./queue/jobQueue";

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/api", checksRouter);

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");
createBullBoard({
  queues: [new BullMQAdapter(playwrightQueue)],
  serverAdapter,
});
app.use("/admin/queues", serverAdapter.getRouter());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

setupWebSocketServer(httpServer);

async function start() {
  try {
    await testConnection();
    console.log("[bloombergly] Database connected");
  } catch (err) {
    console.warn("[bloombergly] Database not available, check persistence will be disabled:", (err as Error).message);
  }

  try {
    await testRedisConnection();
    console.log("[bloombergly] Redis connected");
  } catch (err) {
    console.error("[bloombergly] Redis not available:", (err as Error).message);
  }

  httpServer.listen(PORT, () => {
    console.log(`[bloombergly] Backend running on http://localhost:${PORT}`);
  });
}

start();
