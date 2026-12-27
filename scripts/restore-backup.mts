import { readFile } from "node:fs/promises";
import nextEnv from "@next/env";
import pg from "pg";
import { restoreBackup } from "../src/features/setup/backup.ts";

// Usage: npm run restore-backup -- withlove-backup-2026-12-27.json
// Reads DATABASE_URL from .env.local exactly as the app does. The database must have its tables and be empty.
nextEnv.loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

const [file] = process.argv.slice(2);
const address = process.env.DATABASE_URL;
if (!file || !address) {
  console.error(file ? "Add DATABASE_URL to .env.local first." : "Say which file to restore: npm run restore-backup -- withlove-backup-2026-12-27.json");
  process.exit(1);
}
const client = new pg.Client({ connectionString: address, ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(address) ? false : { rejectUnauthorized: false } });
const query = async <T,>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as T[];
try {
  const backup = JSON.parse(await readFile(file, "utf8"));
  await client.connect();
  await client.query("begin");
  await restoreBackup({ query, transaction: (run) => run({ query, transaction: () => Promise.reject(new Error("Already saving")) }) }, backup);
  await client.query("commit");
  console.log(`Restored ${backup.tables.friends.length} people and ${backup.tables.events.length} events.`);
} catch (error) {
  // Closing without a commit undoes everything.
  console.error("Nothing was changed.", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
