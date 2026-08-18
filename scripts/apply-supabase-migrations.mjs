/**
 * Apply pending Supabase SQL migrations to the linked remote project.
 * Run from repo root: node scripts/apply-supabase-migrations.mjs
 *
 * Requires DATABASE_URL in .env.local (Supabase → Settings → Database → URI)
 * or SUPABASE_DB_URL.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import pg from "pg";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

dotenv.config({ path: path.join(root, ".env.local") });

const connectionString =
  process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL ?? "";

if (!connectionString) {
  console.error(
    "Missing DATABASE_URL or SUPABASE_DB_URL in .env.local.\n" +
      "Add your Supabase Postgres connection string from Dashboard → Settings → Database.",
  );
  process.exit(1);
}

const migrationDir = path.join(root, "supabase", "migrations");
const files = fs
  .readdirSync(migrationDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const seedPath = path.join(root, "supabase", "seed.sql");
const runSeed = process.argv.includes("--seed");

async function main() {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationDir, file), "utf8");
    console.log(`Applying ${file}…`);
    await client.query(sql);
    console.log(`  OK`);
  }

  if (runSeed && fs.existsSync(seedPath)) {
    console.log("Applying seed.sql…");
    await client.query(fs.readFileSync(seedPath, "utf8"));
    console.log("  OK");
  }

  await client.end();
  console.log("Migrations complete.");
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
