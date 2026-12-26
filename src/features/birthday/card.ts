import { z } from "zod";
import { readGift, type Gift, type GiftRow } from "@/features/gift/content";

/** What the page needs. The birth year stays on the server; only the age is sent. */
export type BirthdayCard = Gift & {
  age: number | null;
  dateLabel: string;
  qualities: string[];
  /** The 3D surprise after the candles, if one was chosen. */
  templateId: string | null;
};

export type BirthdayCardRow = GiftRow & {
  templateId?: string | null;
  /** Which birthday this card is for. */
  year: number;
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
  return {
    ...readGift(row, photoBase),
    ...contentSchema.parse(row.content ?? {}),
    templateId: row.templateId ?? null,
    age: ageOnCard(row.event.year, row.year),
    // 2000 is a leap year, so 29 February formats correctly.
    dateLabel: new Date(Date.UTC(2000, row.event.month - 1, row.event.day)).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}
