import fs from "fs";
import path from "path";
import pool from "../src/config/database";

async function migrate() {
  const migrationsDir = path.join(__dirname, "..", "migrations");
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();

  console.log(`[migrate] Found ${files.length} migration(s)`);

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, "utf-8");
    console.log(`[migrate] Running ${file}...`);
    await pool.query(sql);
    console.log(`[migrate] Done: ${file}`);
  }

  console.log("[migrate] All migrations complete");
  await pool.end();
}

migrate().catch((err) => {
  console.error("[migrate] Migration failed:", err);
  process.exit(1);
});
