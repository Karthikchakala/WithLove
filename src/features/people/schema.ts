import { z } from "zod";
import { blankToNull, optional, text } from "@/lib/forms";

export const NOTE_KINDS = [
  { id: "memory", label: "Memory" },
  { id: "joke", label: "Inside joke" },
  { id: "trait", label: "What they're like" },
  { id: "avoid", label: "Never mention" },
] as const;

export const TIERS = [
  { id: 1, label: "Tier 1", hint: "Closest" },
  { id: 2, label: "Tier 2", hint: "Good friends" },
  { id: 3, label: "Tier 3", hint: "Everyone else" },
] as const;

/** Accepts 98765 43210 or +91 98765-43210 and stores +919876543210. */
const phone = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const compact = value.replace(/[\s()-]/g, "");
  return blankToNull(/^[6-9]\d{9}$/.test(compact) ? `+91${compact}` : compact);
}, z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a 10-digit number, or include the country code").nullable().default(null));

const instagram = z.preprocess(
  (value) => (typeof value === "string" ? blankToNull(value.trim().replace(/^@/, "")) : value),
  z.string().regex(/^[\w.]{1,30}$/, "Enter just the username").nullable().default(null),
);

export const noteInput = z.strictObject({
  kind: z.enum(["memory", "joke", "trait", "avoid"]),
  body: text(2000),
  /** Whether writing help may use it. "Never mention" notes are never shared, whatever this says. */
  aiAllowed: z.boolean().default(true),
});

export const personInput = z
  .strictObject({
    name: text(120),
    nickname: optional(text(60)),
    phone,
    instagram,
    email: optional(z.email("Check this email address")),
    tier: z.number().int().min(1).max(3).default(2),
    /** Only used when adding someone; later notes are added on their profile. */
    note: optional(text(2000)),
  })
  .refine((p) => p.phone || p.instagram, {
    path: ["phone"],
    message: "Add a phone number or Instagram ID, so you can forward the link",
  });

export type PersonInput = z.infer<typeof personInput>;
export type NoteInput = z.infer<typeof noteInput>;
