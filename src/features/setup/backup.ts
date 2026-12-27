/**
 * Everything saved, as one file, and the way to put it back. Also used by `npm run restore-backup`,
 * so it uses no path aliases except for types.
 */
import type { Db } from "@/lib/db";

/** In the order they must be put back, because later tables point at earlier ones. */
const TABLES = ["friends", "friend_notes", "events", "event_recipients", "cards", "media", "card_media", "reminders", "ai_drafts"] as const;

export type Backup = { app: "WithLove"; version: 1; madeAt: string; tables: Record<(typeof TABLES)[number], object[]> };

/** One query, so nothing can change halfway through. Private links are included, so the file must be kept private. */
export async function makeBackup(db: Db, now = new Date()): Promise<Backup> {
  const parts = TABLES.map((t) => `'${t}', (select coalesce(json_agg(t), '[]') from ${t} t)`);
  const [row] = await db.query<{ tables: Backup["tables"] }>(`select json_build_object(${parts.join(", ")}) as tables`);
  return { app: "WithLove", version: 1, madeAt: now.toISOString(), tables: row!.tables };
}

/** Puts a backup into an empty database. Never mixes it with people who are already there. */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  if (backup?.app !== "WithLove" || backup.version !== 1 || !TABLES.every((t) => Array.isArray(backup.tables?.[t]))) throw new Error("This isn't a WithLove backup file.");
  return db.transaction(async (tx) => {
    const [found] = await tx.query<{ full: boolean }>("select exists (select 1 from friends) or exists (select 1 from events) or exists (select 1 from media) as full");
    if (found!.full) throw new Error("This database already has things saved in it. A backup only goes into an empty one.");
    for (const t of TABLES) {
      await tx.query(`insert into ${t} overriding system value select * from json_populate_recordset(null::${t}, $1::json)`, [JSON.stringify(backup.tables[t])]);
    }
    // New people carry on from the highest key.
    await tx.query("select setval(pg_get_serial_sequence('friends', 'person_no'), (select coalesce(max(person_no), 0) + 1 from friends), false)");
  });
}
