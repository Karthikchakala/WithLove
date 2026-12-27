import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { Db } from "./db";

const INIT = "supabase/migrations/0001_init.sql";
const PEOPLE = "supabase/migrations/0003_unique_people.sql";
const DELETED = "supabase/migrations/0004_undo_delete.sql";
/** Every table and rule, for a new database. */
export const readSchema = async () => (await Promise.all([INIT, PEOPLE, DELETED].map((path) => readFile(path, "utf8")))).join("\n");

/** The same Postgres schema, running inside this process and saved to `.data/`. */
export async function openLocalDatabase(directory = ".data"): Promise<Db> {
  const [schema, people, deleted] = await Promise.all([INIT, PEOPLE, DELETED].map((path) => readFile(path, "utf8"))) as [string, string, string];
  // A changed schema starts a fresh local database.
  const version = createHash("sha256").update(schema).digest("hex").slice(0, 8);
  await mkdir(directory, { recursive: true });
  const db = await prepare(new PGlite(`${directory}/db-${version}`), `${schema}${people}${deleted}`);
  // Brings a local database made before this change up to date, keeping what's in it.
  const { rows } = await db.query("select 1 from information_schema.columns where table_name = 'friends' and column_name = 'person_no'");
  if (rows.length === 0) await db.exec(people);
  await db.exec(deleted);
  return wrapPglite(db);
}

export async function prepare(db: PGlite, schema: string) {
  const { rows } = await db.query("select 1 from pg_tables where tablename = 'friends'");
  if (rows.length === 0) await db.exec(`create role anon; create role authenticated; ${schema}`);
  return db;
}

export function wrapPglite(pglite: PGlite): Db {
  const wrap = (client: PGlite | Transaction): Db => ({
    query: async <T>(sql: string, params: unknown[] = []) => (await client.query<T>(sql, params)).rows,
    transaction: (run) => run(wrap(client)),
  });
  return { ...wrap(pglite), transaction: (run) => pglite.transaction((tx) => run(wrap(tx))) };
}
