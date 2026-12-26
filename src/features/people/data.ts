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
     from friends where (archived_at is not null) = $1 order by lower(name)`,
    [paused],
  );

export async function getPerson(db: Db, id: string): Promise<Person | null> {
  return (await db.query<Person>(`select ${PERSON} from friends where id = $1`, [id]))[0] ?? null;
}

/** Stops the same person being saved twice, and says who already has the detail. */
async function onlyOnce<T>(db: Db, id: string | null, p: PersonInput, save: () => Promise<T>): Promise<T> {
  const [same] = await db.query<Person>(
    `select ${PERSON} from friends where id is distinct from $1::uuid
       and (phone_e164 = $2 or lower(instagram) = lower($3) or lower(email) = lower($4) or lower(trim(name)) = lower(trim($5)))
     order by phone_e164 = $2 desc nulls last, lower(instagram) = lower($3) desc nulls last, lower(email) = lower($4) desc nulls last limit 1`,
    [id, p.phone, p.instagram, p.email, p.name],
  );
  if (same) {
    const who = `${same.name} (${same.key}${same.paused ? ", paused" : ""})`;
    const matches = (a: string | null, b: string | null) => a !== null && a.toLowerCase() === b?.toLowerCase();
    if (matches(same.phone, p.phone)) throw new FormProblem("phone", `${who} already has this number`);
    if (matches(same.instagram, p.instagram)) throw new FormProblem("instagram", `${who} already has this Instagram ID`);
    if (matches(same.email, p.email)) throw new FormProblem("email", `${who} already has this email`);
    throw new FormProblem("name", `${who} is already saved. If this is someone else, add a surname or initial`);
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
    `update friends set name = $2, nickname = $3, phone_e164 = $4, instagram = $5, email = $6 where id = $1`,
    [id, p.name, p.nickname, p.phone, p.instagram, p.email],
  ));

/** Someone paused has no reminders, no new events and no working links until they are resumed. Nothing is deleted. */
export const setPaused = (db: Db, id: string, paused: boolean) =>
  db.query(`update friends set archived_at = case when $2 then now() end where id = $1`, [id, paused]);

export const listNotes = (db: Db, personId: string) =>
  db.query<Note>(`select id, kind, body, ai_allowed as "aiAllowed" from friend_notes where friend_id = $1 order by created_at desc`, [personId]);

export const addNote = (db: Db, personId: string, note: NoteInput) =>
  db.query(`insert into friend_notes (friend_id, kind, body, ai_allowed) values ($1, $2, $3, $4)`, [personId, note.kind, note.body, note.aiAllowed]);

export const deleteNote = (db: Db, personId: string, noteId: string) =>
  db.query(`delete from friend_notes where id = $1 and friend_id = $2`, [noteId, personId]);

export const shareNote = (db: Db, personId: string, noteId: string, allowed: boolean) =>
  db.query(`update friend_notes set ai_allowed = $3 where id = $1 and friend_id = $2`, [noteId, personId, allowed]);

/**
 * Removes someone, their notes and every page made for them.
 * An event shared with others stays for them; one that was only theirs goes too.
 */
export const deletePerson = (db: Db, id: string) =>
  db.transaction(async (tx) => {
    const theirs = await tx.query<{ id: string }>(`select distinct event_id as id from cards where friend_id = $1`, [id]);
    const gone = await tx.query(`delete from friends where id = $1 returning id`, [id]);
    if (gone.length === 0) return;
    await tx.query(
      `delete from events e where e.id in (select value::uuid from json_array_elements_text($1::json))
         and not exists (select 1 from cards where event_id = e.id)`,
      [JSON.stringify(theirs.map((e) => e.id))],
    );
  });
