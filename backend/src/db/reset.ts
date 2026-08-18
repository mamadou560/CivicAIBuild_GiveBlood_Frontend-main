import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DROP_ORDER = [
  "donations",
  "alert_waves",
  "notification_logs",
  "donor_responses",
  "blood_inventory",
  "blood_requests",
  "hospital_staff",
  "admins",
  "donors",
  "hospitals",
  "blood_types",
];

async function reset() {
  const conn = await pool.getConnection();
  try {
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const table of DROP_ORDER) {
      await conn.query(`DROP TABLE IF EXISTS ${table}`);
    }
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    console.log("Dropped existing tables.");

    const schemaPath = path.join(__dirname, "schema.sql");
    const sql = fs.readFileSync(schemaPath, "utf8");
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const statement of statements) {
      await conn.query(statement);
    }
    console.log("Schema recreated.");
  } finally {
    conn.release();
    await pool.end();
  }
}

reset().catch((err) => {
  console.error("Reset failed:", err);
  process.exit(1);
});
