import { z } from "zod";
import { EVENT_KINDS } from "@/features/events/schema";
import { getPerson } from "@/features/people/data";
import type { Db } from "@/lib/db";
import { FormProblem, optional, text } from "@/lib/forms";
import { PROMPT_VERSION, type DraftRequest } from "./gemini";
import { LANGUAGES, TONES, type Draft } from "./options";

export const draftInput = z.strictObject({
  kind: z.enum(EVENT_KINDS.map((k) => k.id)),
  title: optional(text(120)),
  partnerName: optional(text(120)),
  /** Null when the event is new, or for several people. */
  cardId: z.uuid().nullable(),
  personId: z.uuid().nullable(),
  newName: optional(text(120)),
  turning: z.number().int().min(1).max(150).nullable(),
  mention: optional(text(500)),
  tone: z.enum(TONES.map((t) => t.id)),
  language: z.enum(LANGUAGES.map((l) => l.id)),
});
export type DraftInput = z.infer<typeof draftInput>;

const firstName = (name: string) => name.trim().split(/\s+/)[0]!;

/** Gathers what may be shared. "Never mention" notes stay here, as do notes the owner has kept back. */
export async function draftRequest(db: Db, input: DraftInput): Promise<DraftRequest> {
  const { personId, cardId, newName, ...rest } = input;
  // A festival's greeting names no one, so nothing about them is shared either.
  const common = input.kind === "festival";
  const person = personId && !common ? await getPerson(db, personId) : null;
  if (!person) {
    if (!newName && (input.kind === "letter" || input.kind === "birthday" || input.kind === "anniversary")) {
      throw new FormProblem("form", "Choose who this is for first.");
    }
    return { ...rest, name: newName && !common ? firstName(newName) : "not given, because this may go to several friends; don't use a name", notes: [], earlier: [] };
  }
  const [notes, earlier] = await Promise.all([
    db.query<{ kind: string; body: string }>(
      `select kind, body from friend_notes where friend_id = $1 and ai_allowed and kind <> 'avoid' order by created_at desc limit 20`,
      [person.id],
    ),
    db.query<{ message: string }>(
      `select content->>'message' as message from cards
       where friend_id = $1 and event_kind = $2 and id is distinct from $3::uuid and content->>'message' is not null
       order by created_at desc limit 3`,
      [person.id, input.kind, cardId],
    ),
  ]);
  return { ...rest, name: person.nickname ?? firstName(person.name), notes, earlier: earlier.map((e) => e.message) };
}

/** Drafts for an event that isn't saved yet have nowhere to belong, so they aren't kept. */
export async function saveDrafts(db: Db, cardId: string | null, tone: string, texts: readonly string[]): Promise<Draft[]> {
  if (!cardId) return texts.map((t) => ({ id: null, text: t }));
  const saved: Draft[] = [];
  for (const output of texts) {
    const [row] = await db.query<{ id: string }>(
      `insert into ai_drafts (card_id, tone, prompt_version, output) values ($1, $2, $3, $4) returning id`,
      [cardId, tone, PROMPT_VERSION, output],
    );
    saved.push({ id: row!.id, text: output });
  }
  return saved;
}

export const chooseDraft = (db: Db, id: string) =>
  db.query(`update ai_drafts set chosen = (id = $1) where card_id = (select card_id from ai_drafts where id = $1)`, [id]);
