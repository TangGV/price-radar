import fs from "node:fs";
import path from "node:path";

import { closePool, getPool } from "../src/lib/db/pool";

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("缺少 DATABASE_URL。迁移不会连到别的存储。");
  }
  const file = path.join(process.cwd(), "src", "lib", "db", "schema.sql");
  const sql = fs.readFileSync(file, "utf8");
  const pool = getPool();
  await pool.query(sql);
  await pool.query(
    `INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT (id) DO NOTHING`,
    ["001_phase1_catalog"],
  );
  console.log("migration applied: 001_phase1_catalog");
  await closePool();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await closePool();
  process.exit(1);
});
