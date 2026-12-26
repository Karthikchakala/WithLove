import { describe, expect, it } from "vitest";
import { EVENT_KINDS, eventInput } from "@/features/events/schema";
import { availableTemplates, TEMPLATES } from "@/templates/registry";

const friendId = "7f1b6a52-6a8e-4a55-9a0e-0d3a3b1f2c11";
const person = { friendId };
const newPerson = { new: { name: "Asha", phone: "+919876543210", instagram: "@asha.r", email: "" } };
const day = { month: 10, day: 29, year: 2027 };
const examples = {
  birthday: { kind: "birthday", person: newPerson, dateOfBirth: { month: 2, day: 29, year: null } },
  letter: { kind: "letter", person, title: "For you", message: "Hello" },
  memory: { kind: "memory", recipients: [friendId], title: "Goa", photoIds: [friendId] },
  special_day: { kind: "special_day", person, title: "First job", date: day, repeatsYearly: true },
  festival: { kind: "festival", recipients: [friendId], title: "Diwali", date: day },
  anniversary: { kind: "anniversary", person, partnerName: "Ravi", startedOn: day },
  other: { kind: "other", recipients: [friendId], title: "Farewell", date: day, repeatsYearly: false },
};
const valid = (input: unknown) => eventInput.safeParse(input).success;

describe("event forms", () => {
  it("has an example for every category", () => {
    expect(Object.keys(examples).sort()).toEqual(EVENT_KINDS.map((k) => k.id).sort());
  });
  it.each(Object.entries(examples))("accepts a %s", (_, input) => {
    expect(eventInput.safeParse(input).error).toBeUndefined();
  });
  it("tidies contact details and reminds the day before and on the day", () => {
    const saved = eventInput.parse(examples.birthday);
    expect(saved).toMatchObject({ person: { new: { instagram: "asha.r", email: null } }, remindDaysBefore: [1, 0] });
  });
  it("needs a way to forward the link", () => {
    expect(valid({ ...examples.birthday, person: { new: { name: "Asha" } } })).toBe(false);
    expect(valid({ ...examples.birthday, person: { new: { name: "Asha", instagram: "asha" } } })).toBe(true);
  });
  it("rejects fields from another category", () => {
    expect(valid({ ...examples.festival, person })).toBe(false);
    expect(valid({ ...examples.birthday, recipients: [friendId] })).toBe(false);
  });
  it("rejects impossible or incomplete dates", () => {
    expect(valid({ ...examples.birthday, dateOfBirth: { month: 2, day: 29, year: 2001 } })).toBe(false);
    expect(valid({ ...examples.festival, date: { ...day, year: null } })).toBe(false);
    expect(valid({ ...examples.other, date: { ...day, year: null } })).toBe(false);
  });
  it("rejects an empty letter and a memory without photos", () => {
    expect(valid({ ...examples.letter, message: " " })).toBe(false);
    expect(valid({ ...examples.memory, photoIds: [] })).toBe(false);
  });
});

describe("templates", () => {
  it("has 10 with unique ids, all usable for birthdays", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(10);
    expect(TEMPLATES.every((t) => t.kinds.includes("birthday"))).toBe(true);
  });
  it("never offers one that isn't built yet", () => {
    expect(availableTemplates("birthday", []).every((t) => t.load)).toBe(true);
  });
});
