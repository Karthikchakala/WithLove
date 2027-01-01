import { z } from "zod";
import type { Track } from "@/features/events/schema";
import { dateIn, startOfDay } from "@/lib/dates";
import { BIRTHDAY_MUSIC } from "@/features/gift/music";
import { readGift, type Gift, type GiftRow } from "@/features/gift/content";

/** What the page needs. The birth year stays on the server; only the age is sent. */
export type BirthdayCard = Omit<Gift, "track"> & {
  /** Their own song, or the birthday music. */
  track: Track;
  age: number | null;
  dateLabel: string;
  qualities: string[];
  /** Midnight on the day, for the countdown on an early look. */
  opensAt: number;
};

export type BirthdayCardRow = GiftRow & {
  /** Which birthday this card is for. */
  year: number;
  occursOn?: string | null;
  event: { month: number; day: number; year: number | null };
};

const DEFAULT_QUALITIES = ["special", "kind", "funny", "generous", "wonderful"];

const contentSchema = z.object({
  qualities: z.array(z.string().trim().min(1)).min(1).catch(DEFAULT_QUALITIES),
});

/**
 * The age they turn on this card's birthday. It uses the card's year, not today's
 * date, so last year's card still shows last year's age.
 */
export function ageOnCard(birthYear: number | null, cardYear: number): number | null {
  if (birthYear === null) return null;
  const age = cardYear - birthYear;
  return age > 0 ? age : null;
}

export function toBirthdayCard(row: BirthdayCardRow, photoBase = ""): BirthdayCard {
  const { qualities } = contentSchema.parse(row.content ?? {});
  const { month, day } = row.event;
  const opens = row.occursOn ?? dateIn(row.year, month, day);
  const gift = readGift(row, photoBase);
  return {
    ...gift,
    track: gift.track ?? BIRTHDAY_MUSIC,
    qualities,
    opensAt: startOfDay(opens).getTime(),
    age: ageOnCard(row.event.year, row.year),
    // 2000 is a leap year, so 29 February formats correctly.
    dateLabel: new Date(Date.UTC(2000, row.event.month - 1, row.event.day)).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}
