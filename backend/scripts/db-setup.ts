import { Pool } from "pg";
import fs from "fs";
import path from "path";

const dbName = process.env.DB_NAME || "shipr_db";

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  database: "postgres",
  user: process.env.DB_USER || process.env.USER || "postgres",
  password: process.env.DB_PASSWORD || "",
});

async function setup() {
  console.log(`[db:setup] Dropping database "${dbName}"...`);
  await pool.query(`DROP DATABASE IF EXISTS "${dbName}"`);

  console.log(`[db:setup] Creating database "${dbName}"...`);
  await pool.query(`CREATE DATABASE "${dbName}"`);
  await pool.end();

  // Run migrations against the fresh database
  const appPool = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432", 10),
    database: dbName,
    user: process.env.DB_USER || process.env.USER || "postgres",
    password: process.env.DB_PASSWORD || "",
  });

  const migrationsDir = path.join(__dirname, "migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.log(`[db:setup] Running ${files.length} migration(s)...`);
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    await appPool.query(sql);
    console.log(`[db:setup] Done: ${file}`);
  }

  await appPool.end();
  console.log("[db:setup] Database ready");
}

setup().catch((err) => {
  console.error("[db:setup] Failed:", err);
  process.exit(1);
});
