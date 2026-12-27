import { randomBytes } from "node:crypto";
import { addPerson } from "@/features/people/data";
import { dateIn, nextOccurrence } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { FormProblem } from "@/lib/forms";
import { TEMPLATES } from "@/templates/registry";
import { CLOSES, CLOSES_AT, startWindow } from "./window";
import type { CardEdit, EventInput, EventKind, Track } from "./schema";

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
/** Someone deleted is left out here, so no screen can show them by mistake. */
export const FROM = `from cards c join events e on e.id = c.event_id join friends f on f.id = c.friend_id and f.deleted_at is null`;

/** Next events first. Recent ones stay for three days if the link was never passed on. */
export const comingUp = (db: Db, today: string, limit = 8) =>
  db.query<CardSummary>(
    `select ${summary()} ${FROM}
     where f.archived_at is null and c.event_kind <> 'memory' and (
       c.occurs_on >= $1::date
       or (c.occurs_on >= $1::date - 3 and c.status <> 'forwarded' and c.first_opened_at is null))
     order by c.occurs_on, lower(f.name) limit $2`,
    [today, limit],
  );

/** Letters without a date never come up by themselves, so they are listed separately. */
export const waitingToSend = (db: Db) =>
  db.query<CardSummary>(
    `select ${summary()} ${FROM}
     where f.archived_at is null and c.event_kind <> 'memory' and c.occurs_on is null and c.status <> 'forwarded' and c.first_opened_at is null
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

export type MemorySummary = { id: string; title: string; people: string; happenedOn: string | null; cover: string | null; photos: number };

/** Each memory once, however many people were there, newest first. */
export const listMemories = (db: Db, personId: string | null = null) =>
  db.query<MemorySummary>(
    `select m.*, (select count(*)::int from card_media where card_id = m.id) as photos,
       (select media_id from card_media where card_id = m.id order by position limit 1) as cover
     from (
       select (array_agg(c.id order by c.id))[1] as id, e.title, string_agg(f.name, ', ' order by lower(f.name)) as people,
         max(c.content->>'happenedOn') as "happenedOn", max(e.created_at) as made
       ${FROM} where c.event_kind = 'memory' group by e.id, e.title
       having $1::uuid is null or bool_or(c.friend_id = $1::uuid)
     ) m order by m."happenedOn" desc nulls last, m.made desc`,
    [personId],
  );

/**
 * Every photo on page `c`, in order. A birthday's own come first, then those from each memory they are tagged in,
 * oldest first. A photo in both shows once. SQL, so the page and the photo check can never disagree.
 */
export const PAGE_PHOTOS = `
  select m.id, m.storage_path as path, m.width, m.height, min(p.rank) as rank
  from (
    select media_id, position::bigint as rank from card_media where card_id = c.id
    union all
    select cm.media_id, 1000 + row_number() over (order by mem.content->>'happenedOn' nulls last, mem.created_at, cm.position)
    from cards mem join card_media cm on cm.card_id = mem.id
    where c.event_kind = 'birthday' and mem.event_kind = 'memory' and mem.friend_id = c.friend_id
  ) p join media m on m.id = p.media_id group by m.id`;

/** The photos a birthday page gets from memories, without the ones chosen for it. */
export const memoryPhotos = async (db: Db, cardId: string) =>
  (await db.query<{ id: string }>(`select p.id from cards c cross join lateral (${PAGE_PHOTOS}) p where c.id = $1 and p.rank > 1000 order by p.rank`, [cardId])).map((p) => p.id);

export type WishLink = Pick<CardSummary, "id" | "personId" | "personName" | "status"> & { token: string; phone: string | null; instagram: string | null; email: string | null; paused: boolean };

/** Everyone's page for the same event and year as this one. */
export const wishLinks = (db: Db, cardId: string) =>
  db.query<WishLink>(
    `select ${summary()}, c.token, f.phone_e164 as phone, f.instagram, f.email, f.archived_at is not null as paused
     ${FROM} join cards this on this.id = $1 and this.event_id = c.event_id and this.year = c.year order by lower(f.name)`,
    [cardId],
  );

export const setAllReady = (db: Db, cardId: string, now = new Date()) =>
  db.transaction(async (tx) => {
    for (const link of await wishLinks(tx, cardId)) if (link.status === "unfinished") await setStatus(tx, link.id, "ready", now);
  });

export async function countsByKind(db: Db): Promise<Partial<Record<EventKind, number>>> {
  const rows = await db.query<{ kind: EventKind; count: number }>(`select kind, count(*)::int as count from events e
     where exists (select 1 from cards c join friends f on f.id = c.friend_id where c.event_id = e.id and f.deleted_at is null) group by kind`);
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
  content: { message?: string | null; from?: string | null; qualities?: string[]; happenedOn?: string | null };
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
       (select count(distinct s.friend_id)::int from cards s join friends p on p.id = s.friend_id and p.deleted_at is null where s.event_id = e.id) as "sharedWith",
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
  return JSON.stringify(template);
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
    if (input.newPerson) {
      people.push(await addPerson(tx, input.newPerson).catch((error) => {
        throw error instanceof FormProblem ? new FormProblem(`newPerson.${error.field}`, error.message) : error;
      }));
    }

    const { kind } = input;
    // A memory is only stored, so it has no sending date, reminders or extras.
    const { date, ...page } = input.kind === "memory"
      ? { date: null, message: input.message, photoIds: input.photoIds, from: null, qualities: [], track: null, templateId: null, remindDaysBefore: [], lockedUntilDate: false }
      : input;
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
          JSON.stringify(page.remindDaysBefore), page.lockedUntilDate,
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
          content: contentOf(page, input.kind === "memory" ? input.happenedOn : null),
          track: page.track, templateId: page.templateId, photoIds: page.photoIds,
        }),
      );
    }
    return ids;
  });
}

const isoDate = (d: { year: number | null; month: number; day: number }) => dateIn(d.year!, d.month, d.day);
const contentOf = (p: Pick<CardEdit, "message" | "from" | "qualities">, happenedOn: CardEdit["happenedOn"]) => ({
  message: p.message,
  from: p.from,
  qualities: p.qualities,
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

/** Returns the page to show next: the same one, unless its person was untagged from a memory. */
export function updateCard(db: Db, id: string, edit: CardEdit, today: string): Promise<string> {
  return db.transaction(async (tx) => {
    const card = await getCard(tx, id);
    if (!card) throw new FormProblem("form", "This page no longer exists");
    if (card.kind === "memory") return updateMemory(tx, card, edit);
    const { date } = edit;
    if (!date && card.kind !== "letter") throw new FormProblem("date.day", "Add the date");
    if (date && !card.repeatsYearly && date.year === null) throw new FormProblem("date.year", "Add the year");
    if (date?.year && card.repeatsYearly && dateIn(date.year, date.month, date.day) > today) throw new FormProblem("date.year", "This year is in the future");
    if (card.kind === "letter" && !edit.message) throw new FormProblem("message", "Write the letter");

    if (card.status !== "unfinished") checkComplete(card.kind, edit, (await memoryPhotos(tx, id)).length);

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
          id, JSON.stringify(contentOf(edit, null)),
          edit.track ? JSON.stringify(edit.track) : null, edit.templateId, snapshot(edit.templateId),
        ],
      ),
    );
    await attachPhotos(tx, id, edit.photoIds);
    return id;
  });
}

/** One memory, however many people were there, so every copy changes together. */
async function updateMemory(tx: Db, card: CardDetail, edit: CardEdit): Promise<string> {
  const { eventId } = card;
  if (edit.photoIds.length === 0) throw new FormProblem("photoIds", "Add at least one photo");
  await tx.query(`update events set title = $2 where id = $1`, [eventId, edit.title]);
  const content = contentOf({ message: edit.message, from: null, qualities: [] }, edit.happenedOn);
  if (edit.personIds) {
    const tagged = [...new Set(edit.personIds)];
    if (tagged.length === 0) throw new FormProblem("personIds", "Choose at least one person");
    const before = (await tx.query<{ id: string }>(`select c.friend_id as id ${FROM} where c.event_id = $1`, [eventId])).map((p) => p.id);
    for (const personId of tagged.filter((p) => !before.includes(p))) {
      await tx.query(`insert into event_recipients (event_id, event_kind, friend_id) values ($1, 'memory', $2)`, [eventId, personId]);
      await insertCard(tx, { eventId, kind: "memory", personId, occursOn: null, year: card.year, content });
    }
    for (const personId of before.filter((p) => !tagged.includes(p))) {
      await tx.query(`delete from cards where event_id = $1 and friend_id = $2`, [eventId, personId]);
      await tx.query(`delete from event_recipients where event_id = $1 and friend_id = $2`, [eventId, personId]);
    }
  }
  const copies = await tx.query<{ id: string }>(`update cards set content = $2 where event_id = $1 returning id`, [eventId, JSON.stringify(content)]);
  for (const copy of copies) await attachPhotos(tx, copy.id, edit.photoIds);
  if (copies.some((c) => c.id === card.id)) return card.id;
  return (await tx.query<{ id: string }>(`select c.id ${FROM} where c.event_id = $1 limit 1`, [eventId]))[0]!.id;
}

/** A birthday needs its letter and photos. It can be saved without them, but not shared. Music plays by itself. */
function checkComplete(kind: EventKind, page: { message?: string | null; photoIds: string[] }, fromMemories: number) {
  if (kind !== "birthday") return;
  const missing = [
    !page.message && (["message", "a letter"] as const),
    page.photoIds.length + fromMemories === 0 && (["photoIds", "at least one photo"] as const),
  ].filter((part) => part !== false);
  if (missing.length === 0) return;
  const names = missing.map(([, name]) => name).join(" and ");
  throw new FormProblem(missing[0]![0], `A birthday page needs ${names}. Add and save ${missing.length > 1 ? "them" : "it"} first`);
}

export async function setStatus(db: Db, id: string, status: "draft" | "ready" | "forwarded", now = new Date()) {
  const card = await getCard(db, id);
  if (!card) throw new FormProblem("form", "This page no longer exists");
  if (card.kind === "memory") throw new FormProblem("form", "Memories are kept here and never sent");
  if (status !== "draft") checkComplete(card.kind, { message: card.content.message, photoIds: card.photoIds }, (await memoryPhotos(db, id)).length);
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
 * once the last has passed. Their song comes along, so it's only ever chosen once. Safe to run any number of times.
 */
export async function prepareNextYear(db: Db, today: string): Promise<number> {
  const due = await db.query<{ id: string; kind: EventKind; month: number; day: number; personId: string; content: { from?: string | null; qualities?: string[] }; track: Track | null }>(
    `select e.id, e.kind, e.month, e.day, last.friend_id as "personId", last.content, last.track
     from events e
     join lateral (
       select distinct on (friend_id) friend_id, content, track, occurs_on from cards where event_id = e.id order by friend_id, year desc
     ) last on true
     join friends f on f.id = last.friend_id and f.archived_at is null
     where e.repeats_yearly and last.occurs_on < $1::date`,
    [today],
  );
  for (const e of due) {
    const occursOn = nextOccurrence(e.month, e.day, today);
    // Two requests at once would try to add the same page; the second is ignored.
    await db.query(
      `insert into cards (event_id, event_kind, friend_id, occurs_on, year, content, token, track)
       values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (event_id, friend_id, year) do nothing`,
      [
        e.id, e.kind, e.personId, occursOn, Number(occursOn.slice(0, 4)),
        JSON.stringify({ from: e.content.from ?? null, qualities: e.content.qualities ?? [] }), newToken(),
        e.track ? JSON.stringify(e.track) : null,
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
