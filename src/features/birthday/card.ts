import { z } from "zod";
import { birthdaySteps } from "@/features/events/schema";
import { dateIn, startOfDay } from "@/lib/dates";
import { readGift, type Gift, type GiftRow } from "@/features/gift/content";

/** What the page needs. The birth year stays on the server; only the age is sent. */
export type BirthdayCard = Gift & {
  age: number | null;
  dateLabel: string;
  qualities: string[];
  /** The 3D surprise after the candles, if one was chosen. */
  templateId: string | null;
  loves: string[];
  /** Chapters. The step is left out when there are none, and so are places. */
  story: string[];
  wishes: string[];
  places: { name: string; note: string | null }[];
  keep: { title: string; year: number; month: number; day: number };
  /** Midnight on the day, for the countdown on an early look. */
  opensAt: number;
};

export type BirthdayCardRow = GiftRow & {
  templateId?: string | null;
  /** Which birthday this card is for. */
  year: number;
  occursOn?: string | null;
  event: { month: number; day: number; year: number | null };
};

const DEFAULT_QUALITIES = ["special", "kind", "funny", "generous", "wonderful"];

const DEFAULT_WISHES = ["A year of good food and easy laughter", "People around you who see how lucky they are", "One big adventure, and plenty of slow mornings", "Every little thing you've been hoping for"];
const NO_STEPS = birthdaySteps.parse({});

const contentSchema = z.object({
  qualities: z.array(z.string().trim().min(1)).min(1).catch(DEFAULT_QUALITIES),
  steps: birthdaySteps.catch(NO_STEPS).default(NO_STEPS),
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
  const { qualities, steps } = contentSchema.parse(row.content ?? {});
  const { month, day } = row.event;
  const opens = row.occursOn ?? dateIn(row.year, month, day);
  return {
    ...readGift(row, photoBase),
    qualities,
    loves: steps.loves.length > 0 ? steps.loves : qualities.map((word) => `You're so ${word}`),
    story: steps.story,
    wishes: steps.wishes.length > 0 ? steps.wishes : DEFAULT_WISHES,
    places: steps.places,
    keep: steps.keep
      ? { title: steps.keep.title, year: steps.keep.date.year!, month: steps.keep.date.month, day: steps.keep.date.day }
      : { title: "Your birthday", year: row.year, month, day },
    opensAt: startOfDay(opens).getTime(),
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
