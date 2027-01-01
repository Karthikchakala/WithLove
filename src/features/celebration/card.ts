import type { EventKind } from "@/features/events/schema";
import { findFestival } from "@/features/events/festivals";
import { FESTIVAL_MUSIC } from "@/features/gift/music";
import { readGift, readSurprise, type Gift, type GiftRow } from "@/features/gift/content";
import { dateIn, daysBetween } from "@/lib/dates";
import { TEMPLATES } from "@/templates/registry";

/** What makes a festival a greeting card instead of doors. */
export type Greeting = {
  /** Chooses the picture on the front. Null for festivals we don't know. */
  festival: string | null;
  /** The owner's message, or a wish for this festival. */
  inside: string;
  /** In the first gift. Never the same words as inside the card. */
  blessing: string;
  /** The owner's words for the scratch card, or a lucky word without any. */
  surprise: string | null;
  lucky: string;
};

/** A page that opens straight into a 3D scene: festivals, anniversaries and other occasions. */
export type SceneCard = Omit<Gift, "name"> & {
  /** Null for festivals, whose greeting is the same for everyone. */
  name: string | null;
  /** On the closed doors, before anything is given away. */
  invitation: string;
  heading: string;
  /** Under the heading. */
  notes: { text: string; lang?: string }[];
  templateId: string;
  /** Something for the scene to spell out, such as the new year. */
  spell: string | null;
  greeting: Greeting | null;
};

export type SceneRow = GiftRow & {
  kind: EventKind;
  title: string;
  year: number;
  occursOn: string | null;
  templateId?: string | null;
  partnerName?: string | null;
  event: { month: number | null; day: number | null; year: number | null };
};

/** The owner's choice if it can be shown, otherwise the scene that suits the occasion. */
export function sceneFor(kind: EventKind, title: string, chosen: string | null | undefined): string {
  if (chosen && TEMPLATES.some((t) => t.id === chosen)) return chosen;
  if (kind === "anniversary") return "golden-rings";
  return (kind === "festival" && findFestival(title)?.templateId) || "gift-box";
}

const LUCKY = ["Joy", "Courage", "Adventure", "Laughter", "Calm", "Good news", "Success", "Wonder"];
/** The same person always finds the same word, however often they look. */
const luckyFor = (name: string) => LUCKY[[...name].reduce((sum, c) => sum + c.codePointAt(0)!, 0) % LUCKY.length]!;
const ANY_BLESSING = "May you always have someone to laugh with, something to look forward to, and a full plate at the end of the day.";
const ANY_WISH = "May this day bring you good food, loud laughter and everyone you love around one table.";

const longDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function ordinal(n: number): string {
  const ending = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${ending}`;
}

export function toSceneCard(row: SceneRow, photoBase = ""): SceneCard {
  const gift = readGift(row, photoBase);
  const base = { ...gift, templateId: sceneFor(row.kind, row.title, row.templateId), spell: null, greeting: null, invitation: `Something for you, ${gift.name}` };
  switch (row.kind) {
    case "anniversary": {
      const { month, day, year } = row.event;
      const names = row.partnerName ? `${gift.name} & ${row.partnerName}` : gift.name;
      const years = year === null ? 0 : row.year - year;
      const began = year && month && day ? dateIn(year, month, day) : null;
      return {
        ...base,
        invitation: `Something for you, ${names}`,
        heading: `Happy ${years > 0 ? `${ordinal(years)} ` : ""}anniversary, ${names}`,
        notes: began && row.occursOn && years > 0
          ? [{ text: `Together since ${longDate(began)}` }, { text: `${daysBetween(began, row.occursOn).toLocaleString("en-IN")} days and counting` }]
          : [],
      };
    }
    case "festival": {
      const festival = findFestival(row.title);
      const greeting = festival?.greeting ?? (/^(happy|merry|blessed)\b/i.test(row.title) ? row.title : `Happy ${row.title}`);
      return {
        ...base,
        name: null,
        invitation: "Something for you",
        track: gift.track ?? FESTIVAL_MUSIC,
        greeting: { festival: festival?.id ?? null, inside: gift.message ?? festival?.wish ?? ANY_WISH, blessing: (gift.message && festival?.wish) || ANY_BLESSING, surprise: readSurprise(row.content), lucky: luckyFor(gift.name) },
        heading: greeting,
        notes: festival?.telugu ? [{ text: festival.telugu, lang: "te" }] : [],
        // The card's year, so an old link never changes its mind.
        spell: festival?.id === "new-year" ? String(row.year) : (festival?.name ?? row.title),
      };
    }
    default:
      return { ...base, heading: row.title, notes: [{ text: `For ${gift.name}` }] };
  }
}
