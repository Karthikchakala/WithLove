import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { Db } from "./db";

/** The same Postgres schema, running inside this process and saved to `.data/`. */
export async function openLocalDatabase(directory = ".data"): Promise<Db> {
  const schema = await readFile("supabase/migrations/0001_init.sql", "utf8");
  // A changed schema starts a fresh local database.
  const version = createHash("sha256").update(schema).digest("hex").slice(0, 8);
  await mkdir(directory, { recursive: true });
  return wrapPglite(await prepare(new PGlite(`${directory}/db-${version}`), schema));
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
