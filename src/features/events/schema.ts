import { z } from "zod";

export const EVENT_KINDS = [
  { id: "birthday", label: "Birthday" },
  { id: "anniversary", label: "Anniversary" },
  { id: "function", label: "Function / Other event" },
] as const;

export type EventKind = (typeof EVENT_KINDS)[number]["id"];

const date = {
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
};
const optionalYear = z.number().int().min(1900).max(2200).nullable();
const title = z.string().trim().min(1).max(120);

/** The admin form shows exactly the fields of the chosen kind. Mirrors the checks on the `events` table. */
export const eventInput = z
  .discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("birthday"),
      title,
      friendId: z.uuid(),
      ...date,
      year: optionalYear,
    }),
    z.strictObject({
      kind: z.literal("anniversary"),
      title,
      friendId: z.uuid(),
      partnerFriendId: z.uuid().nullable(),
      partnerName: z.string().trim().min(1).max(120).nullable(),
      ...date,
      year: optionalYear,
    }),
    z.strictObject({
      kind: z.literal("function"),
      title,
      functionType: z.enum(["festival", "celebration", "other"]),
      repeatsYearly: z.boolean(),
      ...date,
      year: optionalYear,
    }),
  ])
  .superRefine((event, ctx) => {
    // 2000 is a leap year, so an unknown year still allows 29 February.
    const lastDay = new Date(Date.UTC(event.year ?? 2000, event.month, 0)).getUTCDate();
    if (event.day > lastDay) {
      ctx.addIssue({ code: "custom", path: ["day"], message: "That date doesn't exist" });
    }
    if (event.kind === "function" && !event.repeatsYearly && event.year === null) {
      ctx.addIssue({ code: "custom", path: ["year"], message: "A one-time event needs a year" });
    }
    if (event.kind === "anniversary" && event.partnerFriendId === event.friendId) {
      ctx.addIssue({ code: "custom", path: ["partnerFriendId"], message: "Choose a different person" });
    }
  });

export type EventInput = z.infer<typeof eventInput>;
