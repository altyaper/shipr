import express from "express";
import cors from "cors";
import checksRouter from "./routes/checks";
import { testConnection } from "./config/database";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/api", checksRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

async function start() {
  try {
    await testConnection();
    console.log("[bloombergly] Database connected");
  } catch (err) {
    console.warn("[bloombergly] Database not available, check persistence will be disabled:", (err as Error).message);
  }

  app.listen(PORT, () => {
    console.log(`[bloombergly] Backend running on http://localhost:${PORT}`);
  });
}

start();
