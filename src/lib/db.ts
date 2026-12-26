import "server-only";
import { LOCAL_TEST_MODE, required } from "./config";

type Row = Record<string, unknown>;

export type Db = {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Everything inside succeeds together or not at all. */
  transaction<T>(run: (db: Db) => Promise<T>): Promise<T>;
};

const store = globalThis as typeof globalThis & { appDatabase?: Promise<Db> };

export function database(): Promise<Db> {
  // A failed start isn't remembered, so the next request can try again.
  return (store.appDatabase ??= open().catch((error) => {
    store.appDatabase = undefined;
    throw error;
  }));
}

async function open(): Promise<Db> {
  if (process.env.NODE_ENV === "development" && LOCAL_TEST_MODE && !process.env.DATABASE_URL) {
    return (await import("./db-local")).openLocalDatabase();
  }
  const { Pool } = await import("pg");
  const address = required("DATABASE_URL");
  // Encrypted unless it stays on this computer. Supabase signs its own certificate, so who signed it isn't checked.
  const ssl = /@(localhost|127\.0\.0\.1)[:/]/.test(address) ? false : { rejectUnauthorized: false };
  const pool = new Pool({ connectionString: address, ssl, max: 3, idleTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would crash the server.
  pool.on("error", (error) => console.error("Database connection dropped:", error.message));

  type Client = { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }> };
  const wrap = (client: Client): Db => ({
    query: async <T>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as T[],
    transaction: (run) => run(wrap(client)),
  });
  return {
    ...wrap(pool),
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const result = await run(wrap(client));
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
