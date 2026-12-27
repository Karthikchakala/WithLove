import type { Db } from "@/lib/db";
import { FormProblem } from "@/lib/forms";
import type { NoteInput, PersonInput } from "./schema";

export type Person = {
  id: string;
  /** Theirs alone, and never given to anyone else: "WL-001". */
  key: string;
  name: string;
  nickname: string | null;
  phone: string | null;
  instagram: string | null;
  email: string | null;
  paused: boolean;
};
export type Note = { id: string; kind: NoteInput["kind"]; body: string; aiAllowed: boolean };

const PERSON = `id, 'WL-' || lpad(person_no::text, greatest(3, length(person_no::text)), '0') as key, name, nickname, phone_e164 as phone, instagram, email, archived_at is not null as paused`;

export const listPeople = (db: Db, paused = false) =>
  db.query<Person & { events: number }>(
    `select ${PERSON}, (select count(distinct event_id)::int from cards where friend_id = friends.id and event_kind not in ('festival', 'memory')) as events
     from friends where (archived_at is not null) = $1 and deleted_at is null order by lower(name)`,
    [paused],
  );

export async function getPerson(db: Db, id: string): Promise<Person | null> {
  return (await db.query<Person>(`select ${PERSON} from friends where id = $1 and deleted_at is null`, [id]))[0] ?? null;
}

export type DeletedPerson = Pick<Person, "id" | "key" | "name"> & { goneOn: string };
/** How long someone deleted can still be restored. */
const KEEP = "interval '30 days'";

export const listDeleted = (db: Db) =>
  db.query<DeletedPerson>(
    `select ${PERSON}, ((deleted_at + ${KEEP}) at time zone 'Asia/Kolkata')::date::text as "goneOn" from friends where deleted_at is not null order by deleted_at desc`,
  );

/** Stops the same person being saved twice, and says who already has the detail. */
async function onlyOnce<T>(db: Db, id: string | null, p: PersonInput, save: () => Promise<T>): Promise<T> {
  const [same] = await db.query<Person & { deleted: boolean }>(
    `select ${PERSON}, deleted_at is not null as deleted from friends where id is distinct from $1::uuid
       and (phone_e164 = $2 or lower(instagram) = lower($3) or lower(email) = lower($4) or lower(trim(name)) = lower(trim($5)))
     order by phone_e164 = $2 desc nulls last, lower(instagram) = lower($3) desc nulls last, lower(email) = lower($4) desc nulls last limit 1`,
    [id, p.phone, p.instagram, p.email, p.name],
  );
  if (same) {
    const who = `${same.name} (${same.key}${same.deleted ? ", deleted" : same.paused ? ", paused" : ""})`;
    const next = same.deleted ? ". Restore them on the People page, or delete them for good there first" : "";
    const matches = (a: string | null, b: string | null) => a !== null && a.toLowerCase() === b?.toLowerCase();
    if (matches(same.phone, p.phone)) throw new FormProblem("phone", `${who} already has this number${next}`);
    if (matches(same.instagram, p.instagram)) throw new FormProblem("instagram", `${who} already has this Instagram ID${next}`);
    if (matches(same.email, p.email)) throw new FormProblem("email", `${who} already has this email${next}`);
    throw new FormProblem("name", `${who} is already saved${next || ". If this is someone else, add a surname or initial"}`);
  }
  try {
    return await save();
  } catch (error) {
    // Two saves at the same moment: the database lets only one through.
    const field = /^friends_(name|phone|instagram|email)$/.exec((error as { constraint?: string }).constraint ?? "")?.[1];
    throw field ? new FormProblem(field, "Someone with this is already saved") : error;
  }
}

export async function addPerson(db: Db, p: PersonInput): Promise<string> {
  const [row] = await onlyOnce(db, null, p, () => db.query<{ id: string }>(
    `insert into friends (name, nickname, phone_e164, instagram, email)
     values ($1, $2, $3, $4, $5) returning id`,
    [p.name, p.nickname, p.phone, p.instagram, p.email],
  ));
  if (p.note) await addNote(db, row!.id, { kind: "memory", body: p.note, aiAllowed: true });
  return row!.id;
}

export const updatePerson = (db: Db, id: string, p: PersonInput) =>
  onlyOnce(db, id, p, () => db.query(
    `update friends set name = $2, nickname = $3, phone_e164 = $4, instagram = $5, email = $6 where id = $1 and deleted_at is null`,
    [id, p.name, p.nickname, p.phone, p.instagram, p.email],
  ));

/** Someone paused has no reminders, no new events and no working links until they are resumed. Nothing is deleted. */
export const setPaused = (db: Db, id: string, paused: boolean) =>
  db.query(`update friends set archived_at = case when $2 then now() end where id = $1 and deleted_at is null`, [id, paused]);

export const listNotes = (db: Db, personId: string) =>
  db.query<Note>(`select id, kind, body, ai_allowed as "aiAllowed" from friend_notes where friend_id = $1 order by created_at desc`, [personId]);

export const addNote = (db: Db, personId: string, note: NoteInput) =>
  db.query(`insert into friend_notes (friend_id, kind, body, ai_allowed) values ($1, $2, $3, $4)`, [personId, note.kind, note.body, note.aiAllowed]);

export const updateNote = (db: Db, personId: string, noteId: string, note: Pick<NoteInput, "kind" | "body">) =>
  db.query(`update friend_notes set kind = $3, body = $4 where id = $1 and friend_id = $2`, [noteId, personId, note.kind, note.body]);

export const deleteNote = (db: Db, personId: string, noteId: string) =>
  db.query(`delete from friend_notes where id = $1 and friend_id = $2`, [noteId, personId]);

export const shareNote = (db: Db, personId: string, noteId: string, allowed: boolean) =>
  db.query(`update friend_notes set ai_allowed = $3 where id = $1 and friend_id = $2`, [noteId, personId, allowed]);

/**
 * Hides someone everywhere and closes their links, keeping it all for 30 days.
 * They count as paused meanwhile, so anything that skips paused people skips them too.
 */
export const deletePerson = (db: Db, id: string) =>
  db.query(`update friends set deleted_at = now(), archived_at = coalesce(archived_at, now()) where id = $1 and deleted_at is null`, [id]);

/** Brings them back as they were: someone paused before being deleted is still paused. */
export const restorePerson = (db: Db, id: string) =>
  db.query(`update friends set archived_at = nullif(archived_at, deleted_at), deleted_at = null where id = $1 and deleted_at is not null`, [id]);

/** Removes everyone whose 30 days are over. */
export async function clearDeleted(db: Db): Promise<number> {
  const over = await db.query<{ id: string }>(`select id from friends where deleted_at < now() - ${KEEP}`);
  for (const { id } of over) await removeForGood(db, id);
  return over.length;
}

/**
 * Removes someone already deleted, their notes and every page made for them.
 * An event shared with others stays for them; one that was only theirs goes too.
 */
export const removeForGood = (db: Db, id: string) =>
  db.transaction(async (tx) => {
    const theirs = await tx.query<{ id: string }>(`select distinct event_id as id from cards where friend_id = $1`, [id]);
    const gone = await tx.query(`delete from friends where id = $1 and deleted_at is not null returning id`, [id]);
    if (gone.length === 0) return;
    await tx.query(
      `delete from events e where e.id in (select value::uuid from json_array_elements_text($1::json))
         and not exists (select 1 from cards where event_id = e.id)`,
      [JSON.stringify(theirs.map((e) => e.id))],
    );
  });
