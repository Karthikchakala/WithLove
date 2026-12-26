import { z } from "zod";
import { personInput } from "@/features/people/schema";
import { lastDayOf } from "@/lib/dates";
import { optional, text } from "@/lib/forms";

/** The dashboard's category cards, in order. */
export const EVENT_KINDS = [
  { id: "birthday", label: "Birthdays", one: "Birthday", hint: "A letter, photos, a song, then a cake to blow out" },
  { id: "letter", label: "Letters", one: "Letter", hint: "Something to say, sealed in an envelope" },
  { id: "memory", label: "Memories", one: "Memory", hint: "Photos from a trip or a day together" },
  { id: "festival", label: "Festivals", one: "Festival", hint: "One wish, a separate link for each person" },
  { id: "anniversary", label: "Anniversaries", one: "Anniversary", hint: "A couple, and the day it began" },
  { id: "other", label: "Others", one: "Event", hint: "Farewells, first jobs, any special day" },
] as const;

export type EventKind = (typeof EVENT_KINDS)[number]["id"];
export const kindInfo = (kind: EventKind) => EVENT_KINDS.find((k) => k.id === kind)!;
export const isEventKind = (value: string): value is EventKind => EVENT_KINDS.some((k) => k.id === value);

const recipients = {
  personIds: z.array(z.uuid()).default([]),
  newPerson: personInput.nullable().default(null),
};

const date = z
  .strictObject({
    month: z.number("Choose a month").int().min(1).max(12),
    day: z.number("Add the day").int().min(1, "Check the day").max(31, "Check the day"),
    year: z.number().int().min(1900, "Check the year").max(2200, "Check the year").nullable(),
  })
  // 2000 is a leap year, so an unknown year still allows 29 February.
  .refine((d) => d.day <= lastDayOf(d.year ?? 2000, d.month), { path: ["day"], message: "That date doesn't exist" });
const fullDate = date.refine((d) => d.year !== null, { path: ["year"], message: "Add the year" });
const optionalDate = fullDate.nullable().default(null);

/** Songs come from Apple's search, so only Apple addresses are accepted. */
const appleUrl = z.url({ protocol: /^https$/, hostname: /(^|\.)(apple\.com|mzstatic\.com)$/ });
export const track = z.strictObject({
  id: z.number().int(),
  title: z.string().max(300),
  artist: z.string().max(300),
  artwork: appleUrl,
  preview: appleUrl,
});
export type Track = z.infer<typeof track>;

/** The extra steps of a birthday gift. Each one is optional. */
export const birthdaySteps = z.strictObject({
  loves: z.array(text(200)).max(12, "Use up to 12 lines").default([]),
  story: z.array(text(1200)).max(10, "Use up to 10 chapters").default([]),
  wishes: z.array(text(200)).max(12, "Use up to 12 lines").default([]),
  places: z.array(z.strictObject({ name: text(80), note: optional(text(200)) })).max(12, "Use up to 12 places").default([]),
  keep: z.strictObject({ title: text(80), date: fullDate }).nullable().default(null),
});
export type BirthdaySteps = z.infer<typeof birthdaySteps>;

/** What appears on the page. Each person's copy can be edited separately. */
const page = {
  message: optional(text(10_000)),
  photoIds: z.array(z.uuid()).max(30, "Use up to 30 photos").default([]),
  track: track.nullable().default(null),
  templateId: optional(text(60)),
  from: optional(text(60)),
  /** Words for "for being so …" on birthday pages. */
  qualities: z.array(text(30)).max(8, "Use up to 8 words").default([]),
  /** Null for every other category. */
  steps: birthdaySteps.nullable().default(null),
};
const settings = {
  remindDaysBefore: z.array(z.union([z.literal(0), z.literal(1)])).default([1, 0]),
  lockedUntilDate: z.boolean().default(true),
};
const shared = { ...recipients, ...page, ...settings };

/** Each category's form shows exactly these fields. Mirrors the checks on the `events` table. */
export const eventInput = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("birthday"), date, ...shared }),
    z.strictObject({ kind: z.literal("letter"), title: text(120), date: optionalDate, ...shared }),
    z.strictObject({ kind: z.literal("memory"), title: text(120), happenedOn: optionalDate, date: optionalDate, ...shared }),
    z.strictObject({ kind: z.literal("festival"), title: text(120), date: fullDate, ...shared }),
    z.strictObject({ kind: z.literal("anniversary"), partnerName: optional(text(120)), date, ...shared }),
    z.strictObject({ kind: z.literal("other"), title: text(120), date, repeatsYearly: z.boolean(), ...shared }),
  ])
  .superRefine((event, ctx) => {
    const problem = (path: string[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const people = event.personIds.length + (event.newPerson ? 1 : 0);
    if (people === 0) problem(["personIds"], isForOnePerson(event.kind) ? "Choose who this is for" : "Choose at least one person");
    if (people > 1 && isForOnePerson(event.kind)) problem(["personIds"], "Choose one person");
    if (event.kind === "other" && !event.repeatsYearly && event.date.year === null) problem(["date", "year"], "Add the year");
    if (event.kind === "letter" && !event.message) problem(["message"], "Write the letter");
    if (event.kind === "memory" && event.photoIds.length === 0) problem(["photoIds"], "Add at least one photo");
  });
export type EventInput = z.infer<typeof eventInput>;

export const isForOnePerson = (kind: EventKind) => kind === "birthday" || kind === "letter" || kind === "anniversary";

/** Changes to one person's page, plus the event's own date and settings. */
export const cardEdit = z.strictObject({
  title: text(120),
  date: date.nullable().default(null),
  happenedOn: optionalDate,
  partnerName: optional(text(120)),
  ...page,
  ...settings,
});
export type CardEdit = z.infer<typeof cardEdit>;
