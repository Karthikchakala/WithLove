import { sceneFor } from "@/features/celebration/card";
import { daysBetween, fromNow } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { FROM, PAGE_PHOTOS } from "./data";
import type { EventKind } from "./schema";

export type Highlight = {
  /** One of its pages, to open from the story. */
  id: string;
  kind: EventKind;
  heading: string;
  people: string;
  date: string;
  /** "3 days ago" or "1 year ago". */
  when: string;
  /** Photos, or the scene's picture when there are none. Never empty. */
  pictures: string[];
};

const RECENT_DAYS = 90;
/** Something from an earlier year comes back this close to its day. */
const NEAR_DAYS = 3;
const MOST = 12;

type Row = { id: string; kind: EventKind; title: string; people: string[]; date: string; turning: number | null; templateId: string | null; photos: string[] };

/** What happened lately, and the same days in earlier years. One entry per occasion, however many people it was for. */
export async function listHighlights(db: Db, today: string): Promise<Highlight[]> {
  const rows = await db.query<Row>(
    `with happened as (
       select c.id, c.event_id, c.year, c.event_kind as kind, e.title, f.name, c.template_id,
         coalesce(c.occurs_on, (c.content->>'happenedOn')::date) as day,
         case when c.event_kind in ('birthday', 'anniversary') and c.year > e.year then c.year - e.year end as turning
       ${FROM} where f.archived_at is null or c.event_kind = 'memory'
     ), chosen as (
       select event_id, year, kind, title, day, min(turning) as turning, (array_agg(id order by lower(name)))[1] as id,
         (array_agg(template_id order by lower(name)))[1] as "templateId", json_agg(name order by lower(name)) as people
       from happened
       where day <= $1::date and (day >= $1::date - ${RECENT_DAYS} or exists (
         select 1 from generate_series(1, 100) as ago where (day + make_interval(years => ago))::date between $1::date - ${NEAR_DAYS} and $1::date + ${NEAR_DAYS}))
       group by event_id, year, kind, title, day
     )
     select h.id, h.kind, h.title, h.people, h.day::text as date, h.turning, h."templateId",
       (select coalesce(json_agg(p.id order by p.rank), '[]') from (
          select p.id, min(p.rank) as rank from cards c cross join lateral (${PAGE_PHOTOS}) p
          where c.event_id = h.event_id and c.year = h.year group by p.id order by 2 limit 8) p) as photos
     from chosen h order by h.day >= $1::date - ${RECENT_DAYS} desc, h.day desc limit ${MOST}`,
    [today],
  );
  return rows.map((row) => ({
    id: row.id, kind: row.kind, date: row.date, when: ago(row.date, today),
    heading: headingFor(row),
    people: listNames(row.people),
    pictures: row.photos.length > 0
      ? row.photos.map((id) => `/admin/api/photos/${id}`)
      : [`/scenes/${row.kind === "birthday" ? "balloon-sky" : sceneFor(row.kind, row.title, row.templateId)}.webp`],
  }));
}

function headingFor({ kind, title, people, turning }: Row): string {
  if (kind === "birthday") return turning ? `${people[0]} turned ${turning}` : `${people[0]}'s birthday`;
  if (kind === "anniversary") return turning ? `${turning} ${turning === 1 ? "year" : "years"} together` : "Anniversary";
  return title;
}

const listNames = (names: string[]) =>
  names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;

export function ago(date: string, today: string): string {
  const days = daysBetween(date, today);
  if (days < 14) return fromNow(date, today);
  if (days <= RECENT_DAYS) return `${Math.round(days / 7)} weeks ago`;
  const years = Math.round(days / 365.25);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}
