import { dateIn, lastDayOf } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { describeCard } from "./describe";
import { FESTIVALS, findFestival } from "./festivals";
import type { EventKind } from "./schema";

export type CalendarItem = {
  key: string;
  date: string;
  kind: EventKind;
  title: string;
  /** Whose birthday it is, or who a wish is for. Empty for a festival nobody has a wish for yet. */
  detail: string;
  /** Null for a festival that has gone by with nothing saved. */
  href: string | null;
};

/** A month from the address bar as "YYYY-MM", or this month if it isn't one. */
export const readMonth = (value: unknown, today: string) =>
  typeof value === "string" && /^2[01]\d\d-(0[1-9]|1[0-2])$/.test(value) ? value : today.slice(0, 7);

export function moveMonth(month: string, by: number): string {
  const [year, number] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Every date in a month, and how many blank squares come before the 1st when weeks start on Sunday. */
export function monthDays(month: string): { blanks: number; dates: string[] } {
  const [year, number] = month.split("-").map(Number) as [number, number];
  return {
    blanks: new Date(`${month}-01`).getUTCDay(),
    dates: Array.from({ length: lastDayOf(year, number) }, (_, i) => dateIn(year, number, i + 1)),
  };
}

/**
 * Everything in one month, in date order. Yearly events appear in every year from the one they began,
 * even before that year's page exists. Memories and paused people are left out.
 */
export async function listMonth(db: Db, month: string, today: string): Promise<CalendarItem[]> {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const events = await db.query<{ id: string; kind: EventKind; title: string; day: number; since: number | null; yearly: boolean; people: string; personId: string; cardId: string | null }>(
    `select e.id, e.kind, e.title, e.day, e.year as since, e.repeats_yearly as yearly,
       string_agg(distinct f.name, ', ' order by f.name) as people, (array_agg(f.id order by lower(f.name)))[1] as "personId",
       (array_agg(c.id order by lower(f.name)) filter (where c.year = $1))[1] as "cardId"
     from events e join cards c on c.event_id = e.id join friends f on f.id = c.friend_id and f.deleted_at is null and f.archived_at is null
     where e.kind <> 'memory' and e.month = $2 and (e.year = $1 or (e.repeats_yearly and coalesce(e.year, 0) <= $1))
     group by e.id`,
    [year, number],
  );
  const items = events.map((e): CalendarItem => {
    const turning = e.yearly && e.since && year > e.since ? year - e.since : null;
    const isBirthday = e.kind === "birthday";
    return {
      key: e.id,
      date: dateIn(year, number, e.day),
      kind: e.kind,
      title: isBirthday ? e.people : e.kind === "anniversary" ? describeCard({ ...e, turning }) : e.title,
      detail: isBirthday ? describeCard({ ...e, turning }) : e.people,
      // Next year's page is only made once this year's has passed, so until then their profile is the place to go.
      href: e.cardId ? `/admin/cards/${e.cardId}` : `/admin/people/${e.personId}`,
    };
  });

  const saved = new Set(events.filter((e) => e.kind === "festival").map((e) => findFestival(e.title)?.id));
  for (const f of FESTIVALS) {
    const date = f.fixed ? dateIn(year, ...f.fixed) : f.dates?.find((d) => d.startsWith(month));
    if (!date?.startsWith(month) || saved.has(f.id)) continue;
    items.push({ key: f.id, date, kind: "festival", title: f.name, detail: "", href: date >= today ? `/admin/events/festival?festival=${f.id}` : null });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
