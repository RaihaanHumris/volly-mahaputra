import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPool } from "./index.ts";

function loadEnvLocal() {
  for (const name of [".env.local", ".env"]) {
    try {
      const text = readFileSync(resolve(process.cwd(), name), "utf8");
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) process.env[key] = val;
      }
    } catch {
      // ignore missing env files
    }
  }
}

async function main() {
  loadEnvLocal();
  const sql = readFileSync(resolve(process.cwd(), "src/db/schema.sql"), "utf8");
  const pool = createPool();
  try {
    await pool.query(sql);
    console.log("Schema applied successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Failed to apply schema:", err);
  process.exit(1);
});
