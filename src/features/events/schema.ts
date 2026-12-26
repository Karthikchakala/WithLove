import { z } from "zod";

/** The dashboard's home screen cards, in order. */
export const EVENT_KINDS = [
  { id: "birthday", label: "Birthdays" },
  { id: "letter", label: "Letters" },
  { id: "memory", label: "Memories" },
  { id: "special_day", label: "Special Days" },
  { id: "festival", label: "Festivals" },
  { id: "anniversary", label: "Anniversaries" },
  { id: "other", label: "Others" },
] as const;

export type EventKind = (typeof EVENT_KINDS)[number]["id"];

const blankToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value);
const optional = <T extends z.ZodType>(type: T) => z.preprocess(blankToNull, type.nullable().default(null));
const text = (max: number) => z.string().trim().min(1).max(max);

export const friendInput = z
  .strictObject({
    name: text(120),
    nickname: optional(text(60)),
    phone: optional(z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Include the country code, like +91…")),
    instagram: optional(
      z
        .string()
        .trim()
        .transform((handle) => handle.replace(/^@/, ""))
        .pipe(z.string().regex(/^[\w.]{1,30}$/, "Enter just the username")),
    ),
    email: optional(z.email()),
    tier: z.number().int().min(1).max(3).default(2),
    notes: z.array(z.strictObject({ kind: z.enum(["joke", "memory", "trait", "avoid"]), body: text(2000) })).default([]),
  })
  .refine((f) => f.phone || f.instagram, {
    path: ["phone"],
    message: "Add a phone number or Instagram ID, so you can forward the link",
  });

/** Someone already saved, or a new person typed into the same form. */
const person = z.union([z.strictObject({ friendId: z.uuid() }), z.strictObject({ new: friendInput })]);
const recipients = z.array(z.uuid()).min(1, "Choose at least one person");

const date = z
  .strictObject({
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    year: z.number().int().min(1900).max(2200).nullable(),
  })
  // 2000 is a leap year, so an unknown year still allows 29 February.
  .refine((d) => d.day <= new Date(Date.UTC(d.year ?? 2000, d.month, 0)).getUTCDate(), {
    path: ["day"],
    message: "That date doesn't exist",
  });
const fullDate = date.refine((d) => d.year !== null, { path: ["year"], message: "Add the year" });

/** Asked for on every form. */
const page = {
  photoIds: z.array(z.uuid()).max(30).default([]),
  message: optional(text(10_000)),
  trackId: optional(z.string()),
  templateId: optional(z.string()),
  remindDaysBefore: z.array(z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(7), z.literal(14)])).default([1, 0]),
};

/** Each category's form shows exactly these fields. Mirrors the checks on the `events` table. */
export const eventInput = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("birthday"), person, dateOfBirth: date, ...page }),
    z.strictObject({ kind: z.literal("letter"), person, title: text(120), sendOn: fullDate.nullable().default(null), ...page }),
    z.strictObject({
      kind: z.literal("memory"),
      recipients,
      title: text(120),
      happenedOn: fullDate.nullable().default(null),
      sendOn: fullDate.nullable().default(null),
      ...page,
    }),
    z.strictObject({ kind: z.literal("special_day"), person, title: text(120), date, repeatsYearly: z.boolean(), ...page }),
    z.strictObject({ kind: z.literal("festival"), recipients, title: text(120), date: fullDate, ...page }),
    z.strictObject({ kind: z.literal("anniversary"), person, partnerName: optional(text(120)), startedOn: date, ...page }),
    z.strictObject({ kind: z.literal("other"), recipients, title: text(120), date, repeatsYearly: z.boolean(), ...page }),
  ])
  .superRefine((event, ctx) => {
    if ("repeatsYearly" in event && !event.repeatsYearly && event.date.year === null) {
      ctx.addIssue({ code: "custom", path: ["date", "year"], message: "A one-time event needs a year" });
    }
    if (event.kind === "letter" && !event.message) {
      ctx.addIssue({ code: "custom", path: ["message"], message: "Write the letter" });
    }
    if (event.kind === "memory" && event.photoIds.length === 0) {
      ctx.addIssue({ code: "custom", path: ["photoIds"], message: "Add at least one photo" });
    }
  });

export type EventInput = z.infer<typeof eventInput>;
