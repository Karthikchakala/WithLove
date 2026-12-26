import type { Db } from "@/lib/db";
import type { NoteInput, PersonInput } from "./schema";

export type Person = {
  id: string;
  name: string;
  nickname: string | null;
  tier: number;
  phone: string | null;
  instagram: string | null;
  email: string | null;
  archived: boolean;
};
export type Note = { id: string; kind: NoteInput["kind"]; body: string; aiAllowed: boolean };

const PERSON = `id, name, nickname, tier, phone_e164 as phone, instagram, email, archived_at is not null as archived`;

export const listPeople = (db: Db, archived = false) =>
  db.query<Person & { events: number }>(
    `select ${PERSON}, (select count(distinct event_id)::int from cards where friend_id = friends.id) as events
     from friends where (archived_at is not null) = $1 order by tier, lower(name)`,
    [archived],
  );

export async function getPerson(db: Db, id: string): Promise<Person | null> {
  return (await db.query<Person>(`select ${PERSON} from friends where id = $1`, [id]))[0] ?? null;
}

export async function addPerson(db: Db, p: PersonInput): Promise<string> {
  const [row] = await db.query<{ id: string }>(
    `insert into friends (name, nickname, tier, phone_e164, instagram, email)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [p.name, p.nickname, p.tier, p.phone, p.instagram, p.email],
  );
  if (p.note) await addNote(db, row!.id, { kind: "memory", body: p.note, aiAllowed: true });
  return row!.id;
}

export const updatePerson = (db: Db, id: string, p: PersonInput) =>
  db.query(
    `update friends set name = $2, nickname = $3, tier = $4, phone_e164 = $5, instagram = $6, email = $7 where id = $1`,
    [id, p.name, p.nickname, p.tier, p.phone, p.instagram, p.email],
  );

/** Archived people disappear from lists and Coming up, but nothing is deleted. */
export const setArchived = (db: Db, id: string, archived: boolean) =>
  db.query(`update friends set archived_at = case when $2 then now() end where id = $1`, [id, archived]);

export const listNotes = (db: Db, personId: string) =>
  db.query<Note>(`select id, kind, body, ai_allowed as "aiAllowed" from friend_notes where friend_id = $1 order by created_at desc`, [personId]);

export const addNote = (db: Db, personId: string, note: NoteInput) =>
  db.query(`insert into friend_notes (friend_id, kind, body, ai_allowed) values ($1, $2, $3, $4)`, [personId, note.kind, note.body, note.aiAllowed]);

export const deleteNote = (db: Db, personId: string, noteId: string) =>
  db.query(`delete from friend_notes where id = $1 and friend_id = $2`, [noteId, personId]);

export const shareNote = (db: Db, personId: string, noteId: string, allowed: boolean) =>
  db.query(`update friend_notes set ai_allowed = $3 where id = $1 and friend_id = $2`, [noteId, personId, allowed]);

/**
 * Removes someone, their notes and every page made for them. Only for people already archived.
 * An event shared with others stays for them; one that was only theirs goes too.
 */
export const deletePerson = (db: Db, id: string) =>
  db.transaction(async (tx) => {
    const theirs = await tx.query<{ id: string }>(`select distinct event_id as id from cards where friend_id = $1`, [id]);
    const gone = await tx.query(`delete from friends where id = $1 and archived_at is not null returning id`, [id]);
    if (gone.length === 0) return;
    await tx.query(
      `delete from events e where e.id in (select value::uuid from json_array_elements_text($1::json))
         and not exists (select 1 from cards where event_id = e.id)`,
      [JSON.stringify(theirs.map((e) => e.id))],
    );
  });
