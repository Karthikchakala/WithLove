import { z } from "zod";
import { toBirthdayCard, type BirthdayCard, type BirthdayCardRow } from "@/features/birthday/card";
import { toSceneCard, type SceneCard, type SceneRow } from "@/features/celebration/card";
import { PAGE_PHOTOS } from "@/features/events/data";
import type { EventKind } from "@/features/events/schema";
import { CLOSES_AT } from "@/features/events/window";
import type { LetterCard } from "@/features/letter/LetterExperience";
import type { MemoryCard } from "@/features/memory/MemoryExperience";
import { today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { readGift, readHappenedOn } from "./content";

const ROW = `
  select c.event_kind as kind, e.title, c.year, c.content, c.track, c.template_id as "templateId", ${CLOSES_AT} as "closesAt", c.occurs_on::text as "occursOn", e.locked_until_date as locked, e.partner_name as "partnerName",
    json_build_object('name', f.name, 'nickname', f.nickname) as friend,
    json_build_object('month', e.month, 'day', e.day, 'year', e.year) as event,
    (select coalesce(json_agg(json_build_object('id', p.id, 'width', p.width, 'height', p.height) order by p.rank), '[]') from (${PAGE_PHOTOS}) p) as photos
  from cards c join events e on e.id = c.event_id join friends f on f.id = c.friend_id`;
type Row = BirthdayCardRow & SceneRow & { kind: EventKind; locked: boolean; closesAt: number | null };

export type GiftCard = ({ kind: "birthday" } & BirthdayCard) | ({ kind: "letter" } & LetterCard) | ({ kind: "memory" } & MemoryCard) | ({ kind: "scene" } & SceneCard);

/** Null when there is no page to show yet. */
function toCard(row: Row, photoBase: string): GiftCard | null {
  if (row.kind === "birthday") return { kind: "birthday", ...toBirthdayCard(row, photoBase) };
  if (row.kind === "letter") return { kind: "letter", ...readGift(row, photoBase), title: row.title };
  // A memory is its photos, so without any there is nothing to show.
  if (row.kind === "memory" && !row.photos?.length) return null;
  if (row.kind === "memory") return { kind: "memory", ...readGift(row, photoBase), title: row.title, happenedOn: readHappenedOn(row.content) };
  return { kind: "scene", ...toSceneCard(row, photoBase) };
}

export type PublicCard =
  /** `closesAt` is in milliseconds, or null when the owner turned expiry off. */
  | { state: "open"; card: GiftCard; closesAt: number | null }
  /** Says nothing about what was inside. */
  | { state: "expired" }
  | { state: "locked"; name: string | null; opensOn: string };

const isToken = (token: string) => /^[\w-]{22,64}$/.test(token);

/** What someone with the link may see. Unfinished and switched-off pages look like they don't exist, and so do memories and anyone paused. */
export async function loadPublicCard(db: Db, token: string, now = new Date()): Promise<PublicCard | null> {
  if (!isToken(token)) return null;
  const [row] = await db.query<Row>(`${ROW} where c.token = $1 and c.status in ('ready', 'forwarded') and c.event_kind <> 'memory' and f.archived_at is null`, [token]);
  const card = row && toCard(row, `/c/${token}/photos`);
  if (!card) return null;
  if (row.closesAt !== null && row.closesAt <= now.getTime()) return { state: "expired" };
  return row.locked && row.occursOn && row.occursOn > today(now)
    ? { state: "locked", name: card.name, opensOn: row.occursOn }
    : { state: "open", card, closesAt: row.closesAt };
}

/** Where a photo is stored and when its page closes, if this link is open and the photo is on it. */
export async function publicPhotoPath(db: Db, token: string, photoId: string, now = new Date()): Promise<{ path: string; closesAt: number | null } | null> {
  if (!z.uuid().safeParse(photoId).success) return null;
  const page = await loadPublicCard(db, token, now);
  if (page?.state !== "open") return null;
  const [photo] = await db.query<{ path: string }>(
    `select p.path from cards c cross join lateral (${PAGE_PHOTOS}) p where c.token = $1 and p.id = $2`,
    [token, photoId],
  );
  return photo ? { path: photo.path, closesAt: page.closesAt } : null;
}

/** The owner's preview works at any stage. */
export async function loadPreview(db: Db, id: string): Promise<GiftCard | null> {
  const [row] = await db.query<Row>(`${ROW} where c.id = $1 and f.deleted_at is null`, [id]);
  return row ? toCard(row, "/admin/api/photos") : null;
}

/** Remembers the first time only, and returns that page's id then. Pages that aren't open yet can't be marked. */
export async function recordOpened(db: Db, token: string, now = new Date()): Promise<string | null> {
  if ((await loadPublicCard(db, token, now))?.state !== "open") return null;
  const [first] = await db.query<{ id: string }>(`update cards set first_opened_at = now() where token = $1 and first_opened_at is null returning id`, [token]);
  return first?.id ?? null;
}
