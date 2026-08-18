import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./db/pool.js";
import { loadBloodTypeCache } from "./lib/blood-types.js";

const app = createApp();

async function start() {
  try {
    await pool.query("SELECT 1");
    await loadBloodTypeCache();
    console.log("MySQL connected.");
  } catch (err) {
    console.error(
      "MySQL connection failed. Start MySQL (see backend/README.md) then run: npm run db:setup",
    );
    console.error(err);
    process.exit(1);
  }

  app.listen(env.PORT, () => {
    console.log(`GiveBlood API listening on http://localhost:${env.PORT}/api/v1`);
    console.log(`Health: http://localhost:${env.PORT}/api/v1/health`);
  });
}

start();
