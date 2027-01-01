import { z } from "zod";
import { track, type Track } from "@/features/events/schema";
import type { GiftPhoto } from "./Gallery";

/** What every category's page shows. */
export type Gift = {
  name: string;
  from: string | null;
  message: string | null;
  photos: GiftPhoto[];
  track: Track | null;
};

export type GiftRow = {
  content: unknown;
  track?: unknown;
  photos?: { id: string; width: number; height: number }[];
  friend: { name: string; nickname: string | null };
};

const line = z.string().trim().min(1).nullable().catch(null);
/** When a memory happened. */
export const readHappenedOn = (content: unknown) => z.object({ happenedOn: z.iso.date() }).safeParse(content).data?.happenedOn ?? null;

/** What the owner hid under a festival's scratch card. */
export const readSurprise = (content: unknown) => z.object({ surprise: line }).safeParse(content).data?.surprise ?? null;

const contentSchema = z.object({ from: line, message: line });

/** `photoBase` differs because friends and the owner load photos through different checks. */
export function readGift(row: GiftRow, photoBase: string): Gift {
  return {
    ...contentSchema.parse(row.content ?? {}),
    name: row.friend.nickname?.trim() || row.friend.name,
    track: track.nullable().catch(null).parse(row.track ?? null),
    photos: (row.photos ?? []).map(({ id, width, height }) => ({ src: `${photoBase}/${id}`, width, height })),
  };
}
