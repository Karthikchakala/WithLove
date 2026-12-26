import type { EventKind } from "@/features/events/schema";
import { findFestival } from "@/features/events/festivals";
import { readGift, readHappenedOn, type Gift, type GiftRow } from "@/features/gift/content";
import { dateIn, daysBetween } from "@/lib/dates";
import { TEMPLATES } from "@/templates/registry";

/** A page that opens straight into a 3D scene: festivals, anniversaries, other occasions, and memories that chose one. */
export type SceneCard = Gift & {
  /** On the closed doors, before anything is given away. */
  invitation: string;
  heading: string;
  /** Under the heading. */
  notes: { text: string; lang?: string }[];
  templateId: string;
  /** Something for the scene to spell out, such as the new year. */
  spell: string | null;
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
  if (chosen && TEMPLATES.some((t) => t.id === chosen && t.load)) return chosen;
  if (kind === "anniversary") return "golden-rings";
  return (kind === "festival" && findFestival(title)?.templateId) || "gift-box";
}

const longDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function ordinal(n: number): string {
  const ending = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${ending}`;
}

export function toSceneCard(row: SceneRow, photoBase = ""): SceneCard {
  const gift = readGift(row, photoBase);
  const base = { ...gift, templateId: sceneFor(row.kind, row.title, row.templateId), spell: null, invitation: `Something for you, ${gift.name}` };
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
        heading: `${greeting}, ${gift.name}`,
        notes: festival?.telugu ? [{ text: festival.telugu, lang: "te" }] : [],
        // The card's year, so an old link never changes its mind.
        spell: festival?.id === "new-year" ? String(row.year) : null,
      };
    }
    case "memory": {
      const happenedOn = readHappenedOn(row.content);
      return { ...base, invitation: `A memory for ${gift.name}`, heading: row.title, notes: happenedOn ? [{ text: longDate(happenedOn) }] : [] };
    }
    default:
      return { ...base, heading: row.title, notes: [{ text: `For ${gift.name}` }] };
  }
}
