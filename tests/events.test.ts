import { describe, expect, it } from "vitest";
import { EVENT_KINDS, eventInput } from "@/features/events/schema";
import { errorsFrom } from "@/lib/forms";
import { availableTemplates, TEMPLATES } from "@/templates/registry";

const id = "7f1b6a52-6a8e-4a55-9a0e-0d3a3b1f2c11";
const asha = { name: "Asha", phone: "98765 43210", instagram: "@asha.r", email: "" };
const day = { month: 10, day: 29, year: 2027 };
const examples = {
  birthday: { kind: "birthday", newPerson: asha, date: { month: 2, day: 29, year: null } },
  letter: { kind: "letter", personIds: [id], title: "For you", message: "Hello" },
  memory: { kind: "memory", personIds: [id], title: "Goa", photoIds: [id] },
  festival: { kind: "festival", personIds: [id], title: "Diwali", date: day },
  anniversary: { kind: "anniversary", personIds: [id], partnerName: "Ravi", date: day },
  other: { kind: "other", personIds: [id], title: "Farewell", date: day, repeatsYearly: false },
};
const errors = (input: unknown) => {
  const result = eventInput.safeParse(input);
  return result.success ? {} : errorsFrom(result.error);
};

describe("event forms", () => {
  it("has an example for every category", () => {
    expect(Object.keys(examples).sort()).toEqual(EVENT_KINDS.map((k) => k.id).sort());
  });
  it.each(Object.entries(examples))("accepts a %s", (_, input) => {
    expect(errors(input)).toEqual({});
  });
  it("tidies contact details and turns reminders and the lock on", () => {
    expect(eventInput.parse(examples.birthday)).toMatchObject({
      newPerson: { phone: "+919876543210", instagram: "asha.r", email: null },
      remindDaysBefore: [1, 0],
      lockedUntilDate: true,
    });
  });
  it("points each problem at its own field", () => {
    expect(errors({ ...examples.birthday, newPerson: { name: "Asha" } })).toHaveProperty(["newPerson.phone"]);
    expect(errors({ ...examples.birthday, newPerson: null })).toHaveProperty("personIds");
    expect(errors({ ...examples.letter, personIds: [id, "7f1b6a52-6a8e-4a55-9a0e-0d3a3b1f2c12"] })).toHaveProperty("personIds");
    expect(errors({ ...examples.birthday, date: { month: 2, day: 29, year: 2001 } })).toHaveProperty(["date.day"]);
    expect(errors({ ...examples.festival, date: { ...day, year: null } })).toHaveProperty(["date.year"]);
    expect(errors({ ...examples.other, date: { ...day, year: null } })).toHaveProperty(["date.year"]);
    expect(errors({ ...examples.birthday, date: { year: null } })).toHaveProperty(["date.month"]);
    expect(errors({ ...examples.letter, message: " " })).toHaveProperty("message");
    expect(errors({ ...examples.memory, photoIds: [] })).toHaveProperty("photoIds");
  });
  it("rejects fields from another category and songs from other sites", () => {
    expect(errors({ ...examples.festival, partnerName: "Ravi" })).not.toEqual({});
    const track = { id: 1, title: "T", artist: "A", artwork: "https://is1-ssl.mzstatic.com/a.jpg", preview: "https://audio-ssl.itunes.apple.com/a.m4a" };
    expect(errors({ ...examples.festival, track })).toEqual({});
    expect(errors({ ...examples.festival, track: { ...track, preview: "https://apple.com.evil.example/a.m4a" } })).not.toEqual({});
    expect(errors({ ...examples.festival, track: { ...track, preview: "https://notapple.com/a.m4a" } })).not.toEqual({});
  });
});

describe("templates", () => {
  it("has 10 with unique ids, all usable for birthdays", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(10);
    expect(TEMPLATES.every((t) => t.kinds.includes("birthday"))).toBe(true);
  });
  it("offers only finished ones this friend hasn't had", () => {
    const offered = (used: string[]) => availableTemplates("birthday", used).map((t) => t.id);
    expect(offered([])).toEqual(["balloon-sky", "carousel", "lantern-lake"]);
    expect(offered(["carousel"])).toEqual(["balloon-sky", "lantern-lake"]);
  });
  it("offers none where the page can't show them", () => {
    expect(availableTemplates("anniversary", [])).toEqual([]);
  });
  it("gives every finished one a sky, and its scene loads", async () => {
    for (const t of TEMPLATES.filter((t) => t.load)) {
      expect(t.sky).toBeDefined();
      expect(typeof (await t.load!()).default).toBe("function");
    }
  });
});
