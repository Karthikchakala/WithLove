import { FROM, prepareNextYear, summary, type CardSummary } from "@/features/events/data";
import type { Person } from "@/features/people/data";
import { startOfDay, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import type { Mail } from "@/lib/mail";
import { reminderEmail } from "./email";

export type DueCard = CardSummary & Pick<Person, "phone" | "instagram" | "email"> & { token: string };
export type Slot = { daysBefore: 0 | 1; date: string };

const HOUR = 3_600_000;

/**
 * Which reminder belongs to this moment. From 8 PM it's tomorrow's events, until 8 AM takes over
 * with today's, so a late run still sends the right one.
 */
export function slotAt(now: Date): Slot {
  const date = today(now);
  const hour = (now.getTime() - startOfDay(date).getTime()) / HOUR;
  if (hour >= 20) return { daysBefore: 1, date: today(new Date(now.getTime() + 24 * HOUR)) };
  return { daysBefore: hour < 8 ? 1 : 0, date };
}

const due = (now?: Date) => `${summary(now)}, c.token, f.phone_e164 as phone, f.instagram, f.email`;

/** Nothing to do for pages already passed on, so they are left out. */
const dueCards = (db: Db, { daysBefore, date }: Slot, now: Date) =>
  db.query<DueCard>(
    `select ${due(now)} ${FROM}
     where c.occurs_on = $1::date and $2::smallint = any(e.remind_days_before)
       and f.archived_at is null and c.event_kind <> 'memory' and (c.revoked_at is null or c.revoked_at > $3::timestamptz) and c.status <> 'forwarded' and c.first_opened_at is null
     order by lower(f.name)`,
    [date, daysBefore, now.toISOString()],
  );

/** The next event with a date, for trying out the email. */
export const nextCard = async (db: Db, from: string) =>
  (await db.query<DueCard>(`select ${due()} ${FROM} where c.occurs_on >= $1::date and f.archived_at is null and c.event_kind <> 'memory' order by c.occurs_on limit 1`, [from]))[0] ?? null;

/** True for one caller only, however many run at once. Failed and abandoned tries can be taken up again. */
async function claim(db: Db, cardId: string, daysBefore: number): Promise<boolean> {
  const rows = await db.query(
    `insert into reminders (card_id, days_before) values ($1, $2)
     on conflict (card_id, days_before) do update set attempts = reminders.attempts + 1, error = null, created_at = now()
       where reminders.sent_at is null and reminders.attempts < 5
         and (reminders.error is not null or reminders.created_at < now() - interval '10 minutes')
     returning card_id`,
    [cardId, daysBefore],
  );
  return rows.length > 0;
}

export type ReminderRun = { due: number; sent: number; error: string | null };

/** Sends one email covering everything due now. Safe to run any number of times. */
export async function runReminders(db: Db, site: string, send: (mail: Mail) => Promise<void>, now = new Date()): Promise<ReminderRun> {
  await prepareNextYear(db, today(now));
  const slot = slotAt(now);
  const waiting = await dueCards(db, slot, now);
  const mine: DueCard[] = [];
  for (const card of waiting) if (await claim(db, card.id, slot.daysBefore)) mine.push(card);
  if (mine.length === 0) return { due: waiting.length, sent: 0, error: null };

  let error: string | null = null;
  try {
    await send(reminderEmail(mine, slot.daysBefore, site));
  } catch (cause) {
    error = cause instanceof Error ? cause.message.slice(0, 500) : "Unknown problem";
  }
  await db.query(
    `update reminders set sent_at = case when $3::text is null then now() end, error = $3
     where days_before = $2 and card_id in (select value::uuid from json_array_elements_text($1::json))`,
    [JSON.stringify(mine.map((c) => c.id)), slot.daysBefore, error],
  );
  return { due: waiting.length, sent: error ? 0 : mine.length, error };
}

export type SentReminder = { cardId: string; personName: string; title: string; daysBefore: number; at: string; sent: boolean; error: string | null };

export const recentReminders = (db: Db) =>
  db.query<SentReminder>(
    `select r.card_id as "cardId", f.name as "personName", e.title, r.days_before as "daysBefore",
       coalesce(r.sent_at, r.created_at)::text as at, r.sent_at is not null as sent, r.error
     from reminders r join cards c on c.id = r.card_id join events e on e.id = c.event_id join friends f on f.id = c.friend_id
     order by coalesce(r.sent_at, r.created_at) desc limit 8`,
  );
