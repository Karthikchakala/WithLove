import { randomBytes } from "node:crypto";
import { addPerson } from "@/features/people/data";
import { dateIn, nextOccurrence } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { FormProblem } from "@/lib/forms";
import { TEMPLATES } from "@/templates/registry";
import { CLOSES, CLOSES_AT, startWindow } from "./window";
import type { BirthdaySteps, CardEdit, EventInput, EventKind, Track } from "./schema";

export type CardStatus = "unfinished" | "ready" | "forwarded" | "opened" | "expired";

export type CardSummary = {
  id: string;
  eventId: string;
  kind: EventKind;
  title: string;
  personId: string;
  personName: string;
  occursOn: string | null;
  /** The age or number of years reached, when the starting year is known. */
  turning: number | null;
  status: CardStatus;
};

/** One definition of status, so every screen agrees. A closed link outranks everything but an unfinished page. */
const status = (now: Date) => `case when c.status <> 'draft' and ${CLOSES} <= '${now.toISOString()}'::timestamptz then 'expired'
  when c.first_opened_at is not null then 'opened'
  when c.status = 'draft' then 'unfinished' else c.status::text end`;

export const summary = (now = new Date()) => `
  c.id, c.event_id as "eventId", c.event_kind as kind, e.title, c.friend_id as "personId", f.name as "personName",
  c.occurs_on::text as "occursOn", ${status(now)} as status,
  case when e.kind in ('birthday', 'anniversary') and c.year > e.year then c.year - e.year end as turning`;
export const FROM = `from cards c join events e on e.id = c.event_id join friends f on f.id = c.friend_id`;

/** Next events first. Recent ones stay for three days if the link was never passed on. */
export const comingUp = (db: Db, today: string, limit = 8) =>
  db.query<CardSummary>(
    `select ${summary()} ${FROM}
     where f.archived_at is null and (
       c.occurs_on >= $1::date
       or (c.occurs_on >= $1::date - 3 and c.status <> 'forwarded' and c.first_opened_at is null))
     order by c.occurs_on, lower(f.name) limit $2`,
    [today, limit],
  );

/** Letters and memories without a date never come up by themselves, so they are listed separately. */
export const waitingToSend = (db: Db) =>
  db.query<CardSummary>(
    `select ${summary()} ${FROM}
     where f.archived_at is null and c.occurs_on is null and c.status <> 'forwarded' and c.first_opened_at is null
     order by c.created_at desc limit 8`,
  );

export const cardsForPerson = (db: Db, personId: string) =>
  db.query<CardSummary>(
    `select ${summary()} ${FROM} where c.friend_id = $1 order by c.occurs_on desc nulls first, c.created_at desc`,
    [personId],
  );

export const cardsOfKind = (db: Db, kind: EventKind) =>
  db.query<CardSummary>(
    `select ${summary()} ${FROM} where c.event_kind = $1 and f.archived_at is null
     order by c.occurs_on desc nulls first, c.created_at desc limit 200`,
    [kind],
  );

export async function countsByKind(db: Db): Promise<Partial<Record<EventKind, number>>> {
  const rows = await db.query<{ kind: EventKind; count: number }>(`select kind, count(*)::int as count from events group by kind`);
  return Object.fromEntries(rows.map((r) => [r.kind, r.count]));
}

export type CardDetail = CardSummary & {
  token: string;
  year: number;
  month: number | null;
  day: number | null;
  startYear: number | null;
  repeatsYearly: boolean;
  partnerName: string | null;
  remindDaysBefore: (0 | 1)[];
  lockedUntilDate: boolean;
  content: { message?: string | null; from?: string | null; qualities?: string[]; happenedOn?: string | null; steps?: BirthdaySteps };
  track: Track | null;
  templateId: string | null;
  firstOpenedAt: string | null;
  /** When the link stops working, in milliseconds. Null when it never does. */
  closesAt: number | null;
  sharedWith: number;
  photoIds: string[];
};

export async function getCard(db: Db, id: string, now = new Date()): Promise<CardDetail | null> {
  const [card] = await db.query<CardDetail>(
    `select ${summary(now)}, c.token, c.year, e.month, e.day, e.year as "startYear", e.repeats_yearly as "repeatsYearly",
       e.partner_name as "partnerName", to_json(e.remind_days_before) as "remindDaysBefore",
       e.locked_until_date as "lockedUntilDate", c.content, c.track, c.template_id as "templateId",
       c.first_opened_at::text as "firstOpenedAt", ${CLOSES_AT} as "closesAt",
       (select count(distinct friend_id)::int from cards where event_id = e.id) as "sharedWith",
       coalesce((select json_agg(media_id order by position) from card_media where card_id = c.id), '[]') as "photoIds"
     ${FROM} where c.id = $1`,
    [id],
  );
  return card ?? null;
}

/** 144 random bits: impossible to guess. */
const newToken = () => randomBytes(18).toString("base64url");

type NewCard = {
  eventId: string;
  kind: EventKind;
  personId: string;
  occursOn: string | null;
  year: number;
  content: object;
  track?: Track | null;
  templateId?: string | null;
  photoIds?: string[];
};

async function insertCard(db: Db, c: NewCard): Promise<string> {
  const [row] = await db.query<{ id: string }>(
    `insert into cards (event_id, event_kind, friend_id, occurs_on, year, content, track, template_id, template_snapshot, token)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
    [
      c.eventId, c.kind, c.personId, c.occursOn, c.year, JSON.stringify(c.content),
      c.track ? JSON.stringify(c.track) : null, c.templateId ?? null, snapshot(c.templateId), newToken(),
    ],
  );
  await attachPhotos(db, row!.id, c.photoIds ?? []);
  return row!.id;
}

function snapshot(templateId: string | null | undefined): string | null {
  if (!templateId) return null;
  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new FormProblem("templateId", "Choose a template from the list");
  const { load: _load, ...saved } = template;
  return JSON.stringify(saved);
}

async function attachPhotos(db: Db, cardId: string, photoIds: string[]) {
  await db.query(`delete from card_media where card_id = $1`, [cardId]);
  await db.query(
    `insert into card_media (card_id, media_id, position)
     select $1, value::uuid, ordinality from json_array_elements_text($2::json) with ordinality on conflict do nothing`,
    [cardId, JSON.stringify(photoIds)],
  );
}

const TITLES: Partial<Record<EventKind, string>> = { birthday: "Birthday", anniversary: "Anniversary" };

/** Works out the calendar date this page is for, or explains why there isn't one. */
function occurrence(date: { month: number; day: number; year: number | null } | null, yearly: boolean, today: string) {
  if (!date) return null;
  if (yearly) return nextOccurrence(date.month, date.day, today);
  const on = dateIn(date.year!, date.month, date.day);
  if (on < today) throw new FormProblem("date.year", "That date has already passed");
  return on;
}

/** Saves the event, any new person, and one page per person. Returns the pages' ids. */
export function createEvent(db: Db, input: EventInput, today: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    const people = [...new Set(input.personIds)];
    if (input.newPerson) people.push(await addPerson(tx, input.newPerson));

    const { kind, date } = input;
    const yearly = kind === "birthday" || kind === "anniversary" || (kind === "other" && input.repeatsYearly);
    const onePerson = kind === "birthday" || kind === "letter" || kind === "anniversary";
    if (yearly && date?.year && dateIn(date.year, date.month, date.day) > today) {
      throw new FormProblem("date.year", "This year is in the future");
    }
    const occursOn = occurrence(date, yearly, today);

    const [event] = await explain(() =>
      tx.query<{ id: string }>(
        `insert into events (kind, title, month, day, year, repeats_yearly, friend_id, partner_name, remind_days_before, locked_until_date)
         values ($1, $2, $3, $4, $5, $6, $7, $8,
           array(select value::smallint from json_array_elements_text($9::json)), $10) returning id`,
        [
          kind, "title" in input ? input.title : TITLES[kind], date?.month ?? null, date?.day ?? null, date?.year ?? null,
          yearly, onePerson ? people[0] : null, kind === "anniversary" ? input.partnerName : null,
          JSON.stringify(input.remindDaysBefore), input.lockedUntilDate,
        ],
      ),
    );

    const ids: string[] = [];
    for (const personId of people) {
      if (!onePerson) {
        await tx.query(`insert into event_recipients (event_id, event_kind, friend_id) values ($1, $2, $3)`, [event!.id, kind, personId]);
      }
      ids.push(
        await insertCard(tx, {
          eventId: event!.id, kind, personId, occursOn,
          year: Number((occursOn ?? today).slice(0, 4)),
          content: contentOf(input, kind, kind === "memory" ? input.happenedOn : null),
          track: input.track, templateId: input.templateId, photoIds: input.photoIds,
        }),
      );
    }
    return ids;
  });
}

const isoDate = (d: { year: number | null; month: number; day: number }) => dateIn(d.year!, d.month, d.day);
const contentOf = (p: Pick<CardEdit, "message" | "from" | "qualities" | "steps">, kind: EventKind, happenedOn: CardEdit["happenedOn"]) => ({
  message: p.message,
  from: p.from,
  qualities: p.qualities,
  ...(kind === "birthday" && p.steps && { steps: p.steps }),
  happenedOn: happenedOn && isoDate(happenedOn),
});

/** Turns the database's own rules into messages a person can act on. */
async function explain<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const constraint = (error as { constraint?: string }).constraint ?? "";
    if (constraint === "one_birthday_per_friend") {
      throw new FormProblem("personIds", "This person already has a birthday saved. Open it from their profile");
    }
    if (constraint === "birthday_template_never_repeats") {
      throw new FormProblem("templateId", "They've already had this template. Choose another");
    }
    throw error;
  }
}

export function updateCard(db: Db, id: string, edit: CardEdit, today: string): Promise<void> {
  return db.transaction(async (tx) => {
    const card = await getCard(tx, id);
    if (!card) throw new FormProblem("form", "This page no longer exists");
    const { date } = edit;
    if (!date && card.kind !== "letter" && card.kind !== "memory") throw new FormProblem("date.day", "Add the date");
    if (date && !card.repeatsYearly && date.year === null) throw new FormProblem("date.year", "Add the year");
    if (date?.year && card.repeatsYearly && dateIn(date.year, date.month, date.day) > today) throw new FormProblem("date.year", "This year is in the future");
    if (card.kind === "letter" && !edit.message) throw new FormProblem("message", "Write the letter");
    if (card.kind === "memory" && edit.photoIds.length === 0) throw new FormProblem("photoIds", "Add at least one photo");

    const moved = date?.month !== (card.month ?? undefined) || date?.day !== (card.day ?? undefined)
      || (!card.repeatsYearly && (date?.year ?? null) !== card.startYear);
    await tx.query(
      `update events set title = $2, month = $3, day = $4, year = $5, partner_name = $6,
         remind_days_before = array(select value::smallint from json_array_elements_text($7::json)), locked_until_date = $8
       where id = $1`,
      [
        card.eventId, edit.title, date?.month ?? null, date?.day ?? null, date?.year ?? null,
        card.kind === "anniversary" ? edit.partnerName : null, JSON.stringify(edit.remindDaysBefore), edit.lockedUntilDate,
      ],
    );
    if (moved) {
      const occursOn = occurrence(date, card.repeatsYearly, today);
      // Past years keep the date they were made for. A new date also needs new reminders.
      const pages = await tx.query<{ id: string }>(
        `update cards set occurs_on = $2, year = $3 where event_id = $1 and (occurs_on is null or occurs_on >= $4::date) returning id`,
        [card.eventId, occursOn, Number((occursOn ?? today).slice(0, 4)), today],
      );
      // A new date means a new 24 hours, unless expiry is off.
      await tx.query(
        `update cards c set revoked_at = case when c.status = 'draft' then null else ${startWindow("$2")} end
         where c.id in (select value::uuid from json_array_elements_text($1::json)) and c.revoked_at is distinct from 'infinity'`,
        [JSON.stringify(pages.map((p) => p.id)), new Date().toISOString()],
      );
      await tx.query(`delete from reminders where card_id in (select value::uuid from json_array_elements_text($1::json))`, [
        JSON.stringify(pages.map((p) => p.id)),
      ]);
    }
    await explain(() =>
      tx.query(
        `update cards set content = $2, track = $3, template_id = $4, template_snapshot = $5 where id = $1`,
        [
          id, JSON.stringify(contentOf(edit, card.kind, card.kind === "memory" ? edit.happenedOn : null)),
          edit.track ? JSON.stringify(edit.track) : null, edit.templateId, snapshot(edit.templateId),
        ],
      ),
    );
    if (card.kind === "memory") {
      // Everyone shared the same day, so their pages change together.
      await tx.query(`update cards set content = content || jsonb_build_object('happenedOn', $2::text) where event_id = $1`, [
        card.eventId, edit.happenedOn && isoDate(edit.happenedOn),
      ]);
    }
    await attachPhotos(tx, id, edit.photoIds);
  });
}

export async function setStatus(db: Db, id: string, status: "draft" | "ready" | "forwarded", now = new Date()) {
  const card = await getCard(db, id);
  if (!card) throw new FormProblem("form", "This page no longer exists");
  await db.query(
    // The 24 hours start when the link is switched on. Marking it forwarded, or not, doesn't restart them.
    `update cards c set status = $2::card_status, forwarded_at = case when $2 = 'forwarded' then now() end,
       revoked_at = case when $2 = 'draft' then null when c.status = 'draft' then ${startWindow("$3")} else c.revoked_at end
     where id = $1`,
    [id, status, now.toISOString()],
  );
}

/** Opens a link again for 24 hours, keeps it open for good, or goes back to the usual rule. */
export async function setExpiry(db: Db, id: string, expiry: "reopen" | "never" | "usual", now = new Date()) {
  const next = { reopen: `$2::timestamptz + interval '24 hours'`, never: `case when $2::text is not null then 'infinity'::timestamptz end`, usual: startWindow("$2") }[expiry];
  const changed = await db.query(`update cards c set revoked_at = ${next} where c.id = $1 and c.status <> 'draft' returning c.id`, [id, now.toISOString()]);
  if (changed.length === 0) throw new FormProblem("form", "Mark the page as ready first");
}

/** Removes the event and every page made for it, for everyone. */
export const deleteEvent = (db: Db, eventId: string) => db.query(`delete from events where id = $1`, [eventId]);

/**
 * Yearly events need a fresh page each year. This adds the next one, unfinished,
 * once the last has passed. Safe to run any number of times.
 */
export async function prepareNextYear(db: Db, today: string): Promise<number> {
  const due = await db.query<{ id: string; kind: EventKind; month: number; day: number; personId: string; content: { from?: string | null; qualities?: string[] } }>(
    `select e.id, e.kind, e.month, e.day, last.friend_id as "personId", last.content
     from events e
     join lateral (
       select distinct on (friend_id) friend_id, content, occurs_on from cards where event_id = e.id order by friend_id, year desc
     ) last on true
     join friends f on f.id = last.friend_id and f.archived_at is null
     where e.repeats_yearly and last.occurs_on < $1::date`,
    [today],
  );
  for (const e of due) {
    const occursOn = nextOccurrence(e.month, e.day, today);
    // Two requests at once would try to add the same page; the second is ignored.
    await db.query(
      `insert into cards (event_id, event_kind, friend_id, occurs_on, year, content, token)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict (event_id, friend_id, year) do nothing`,
      [
        e.id, e.kind, e.personId, occursOn, Number(occursOn.slice(0, 4)),
        JSON.stringify({ from: e.content.from ?? null, qualities: e.content.qualities ?? [] }), newToken(),
      ],
    );
  }
  return due.length;
}

export async function addMedia(db: Db, m: { path: string; width: number; height: number }): Promise<string> {
  const [row] = await db.query<{ id: string }>(
    `insert into media (storage_path, width, height) values ($1, $2, $3) returning id`,
    [m.path, m.width, m.height],
  );
  return row!.id;
}

export async function mediaPath(db: Db, id: string): Promise<string | null> {
  return (await db.query<{ path: string }>(`select storage_path as path from media where id = $1`, [id]))[0]?.path ?? null;
}

/** Where the full-size original is kept in Google Drive. */
export const setOriginal = (db: Db, mediaId: string, fileId: string) =>
  db.query(`update media set drive_file_id = $2 where id = $1`, [mediaId, fileId]);

export const countOriginals = async (db: Db) =>
  (await db.query<{ photos: number; originals: number }>(`select count(*)::int as photos, count(drive_file_id)::int as originals from media`))[0]!;

/** Templates this person has already had on another birthday. */
export async function usedTemplates(db: Db, personId: string, exceptCard: string | null = null): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `select template_id as id from cards
     where friend_id = $1 and event_kind = 'birthday' and template_id is not null and id is distinct from $2::uuid`,
    [personId, exceptCard],
  );
  return rows.map((r) => r.id);
}
