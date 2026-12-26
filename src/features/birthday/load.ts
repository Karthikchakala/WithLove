import { today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { toBirthdayCard, type BirthdayCard, type BirthdayCardRow } from "./card";

const ROW = `
  select c.year, c.content, c.occurs_on::text as "occursOn", e.locked_until_date as locked,
    json_build_object('name', f.name, 'nickname', f.nickname) as friend,
    json_build_object('month', e.month, 'day', e.day, 'year', e.year) as event
  from cards c join events e on e.id = c.event_id join friends f on f.id = c.friend_id
  where c.event_kind = 'birthday'`;
type Row = BirthdayCardRow & { occursOn: string; locked: boolean };

export type PublicCard = { state: "open"; card: BirthdayCard } | { state: "locked"; name: string; opensOn: string };

const isToken = (token: string) => /^[\w-]{22,64}$/.test(token);

/** What someone with the link may see. Unfinished and switched-off pages look like they don't exist. */
export async function loadPublicCard(db: Db, token: string, now = new Date()): Promise<PublicCard | null> {
  if (!isToken(token)) return null;
  const [row] = await db.query<Row>(`${ROW} and c.token = $1 and c.status in ('ready', 'forwarded') and c.revoked_at is null`, [token]);
  if (!row) return null;
  const card = toBirthdayCard(row);
  return row.locked && row.occursOn > today(now)
    ? { state: "locked", name: card.name, opensOn: row.occursOn }
    : { state: "open", card };
}

/** The owner's preview works at any stage. */
export async function loadPreview(db: Db, id: string): Promise<BirthdayCard | null> {
  const [row] = await db.query<Row>(`${ROW} and c.id = $1`, [id]);
  return row ? toBirthdayCard(row) : null;
}

/** Remembers the first time only. Pages that aren't open yet can't be marked. */
export async function recordOpened(db: Db, token: string, now = new Date()) {
  if ((await loadPublicCard(db, token, now))?.state !== "open") return;
  await db.query(`update cards set first_opened_at = now() where token = $1 and first_opened_at is null`, [token]);
}
