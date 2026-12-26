import { z } from "zod";

/** What the page needs. The birth year stays on the server; only the age is sent. */
export type BirthdayCard = {
  name: string;
  age: number | null;
  dateLabel: string;
  from: string | null;
  qualities: string[];
  message: string | null;
};

export type BirthdayCardRow = {
  /** Which birthday this card is for. */
  year: number;
  content: unknown;
  friend: { name: string; nickname: string | null };
  event: { month: number; day: number; year: number | null };
};

const DEFAULT_QUALITIES = ["special", "kind", "funny", "generous", "wonderful"];

const contentSchema = z.object({
  from: z.string().trim().min(1).nullable().catch(null),
  qualities: z.array(z.string().trim().min(1)).min(1).catch(DEFAULT_QUALITIES),
  message: z.string().trim().min(1).nullable().catch(null),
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

export function toBirthdayCard(row: BirthdayCardRow): BirthdayCard {
  const content = contentSchema.parse(row.content ?? {});
  return {
    ...content,
    name: row.friend.nickname?.trim() || row.friend.name,
    age: ageOnCard(row.event.year, row.year),
    // 2000 is a leap year, so 29 February formats correctly.
    dateLabel: new Date(Date.UTC(2000, row.event.month - 1, row.event.day)).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}
