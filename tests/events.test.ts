import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ordinal, sceneFor, toSceneCard, type SceneRow } from "@/features/celebration/card";
import { FESTIVALS, findFestival, nextFestivalDate } from "@/features/events/festivals";
import { EVENT_KINDS, eventInput } from "@/features/events/schema";
import { errorsFrom } from "@/lib/forms";
import { availableTemplates, TEMPLATES } from "@/templates/registry";
import { SCENES } from "@/templates/scenes";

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
  it("have unique ids, and every finished one can be shown", async () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(Object.keys(SCENES)).toEqual(TEMPLATES.map((t) => t.id));
    const scenes = await Promise.all(Object.values(SCENES).map((load) => load()));
    TEMPLATES.forEach((t, i) => {
      expect(t.sky, t.id).toBeDefined();
      expect(t.doors, t.id).toBeDefined();
      expect(typeof scenes[i]!.default, t.id).toBe("function");
      expect(existsSync(`public/scenes/${t.id}.webp`), `${t.id} picture`).toBe(true);
    });
  }, 30_000);
  it("offer every kind of page except letters and memories at least one", () => {
    for (const { id: kind } of EVENT_KINDS) expect(availableTemplates(kind).length > 0, kind).toBe(kind !== "letter" && kind !== "memory");
  });
});

describe("festivals", () => {
  it.each([
    ["Happy New Year 2027", "new-year"], ["Telugu New Year", "ugadi"], ["Makar Sankranthi", "sankranti"], ["Pongal", "sankranti"],
    ["Yugadi", "ugadi"], ["Dussehra", "dasara"], ["Dasara", "dasara"], ["Bathukamma", "dasara"], ["Deepavali", "diwali"], ["Raksha Bandhan", "rakhi"],
  ])("knows %s", (title, festival) => expect(findFestival(title)?.id).toBe(festival));
  it("doesn't mistake other titles for one", () => {
    for (const title of ["Holiday trip", "Reid's party", "Onam"]) expect(findFestival(title)).toBeUndefined();
  });
  it("each has its own name matched and a finished scene that festivals may use", () => {
    const usable = availableTemplates("festival").map((t) => t.id);
    for (const f of FESTIVALS) {
      expect(findFestival(f.name)).toBe(f);
      expect(usable).toContain(f.templateId);
    }
  });
  it("gives the next date, including today", () => {
    const next = (title: string, today: string) => nextFestivalDate(findFestival(title)!, today);
    expect(next("New Year", "2026-12-26")).toBe("2027-01-01");
    expect(next("New Year", "2027-01-01")).toBe("2027-01-01");
    expect(next("Diwali", "2026-12-26")).toBe("2027-10-29");
    expect(next("Diwali", "2027-10-30")).toBeNull();
    expect(next("Holi", "2026-12-26")).toBe("2027-03-22");
  });
});

describe("celebration pages", () => {
  const card = (change: Partial<SceneRow>) =>
    toSceneCard({
      kind: "festival", title: "Diwali", year: 2027, occursOn: "2027-10-29", content: {},
      friend: { name: "Asha", nickname: null }, event: { month: 10, day: 29, year: 2027 }, ...change,
    });
  const wedding = { kind: "anniversary", title: "Anniversary", occursOn: "2027-02-03", event: { month: 2, day: 3, year: 2020 } } as const;

  it("counts like people do", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 25, 50, 101, 111].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "25th", "50th", "101st", "111th"]);
  });
  it("greet each festival in Telugu too where we know it, and never say who it's for", () => {
    expect(card({})).toMatchObject({ heading: "Happy Diwali", notes: [{ lang: "te" }], templateId: "festival-of-lights", spell: "Diwali" });
    expect(card({ title: "Eid" })).toMatchObject({ heading: "Eid Mubarak", notes: [], templateId: "lantern-lake" });
    expect(card({ title: "Onam" })).toMatchObject({ heading: "Happy Onam", templateId: "gift-box" });
    for (const title of ["Diwali", "Onam", "New Year"]) expect(JSON.stringify(card({ title }))).not.toContain("Asha");
    expect(card({ title: "New Year", year: 2028 })).toMatchObject({ spell: "2028", templateId: "midnight-fireworks" });
  });
  it("give every festival a greeting card with music, and nothing else one", () => {
    expect(card({}).greeting).toMatchObject({ festival: "diwali", ps: null });
    expect(card({}).track).toMatchObject({ title: "Soft festival tune" });
    expect(card({ content: { surprise: " Coffee on me " } }).greeting!.ps).toBe("Coffee on me");
    expect(card({ title: "Onam" }).greeting).toMatchObject({ festival: null });
    for (const f of FESTIVALS) expect(card({ title: f.name }).greeting).toMatchObject({ festival: f.id, inside: f.wish });
    expect(card({ content: { message: "Hi" } }).greeting!.inside).toBe("Hi");
    expect([card(wedding).greeting, card(wedding).track]).toEqual([null, null]);
  });
  it("sign festivals as Karthik unless another name is given", () => {
    expect(card({}).from).toBe("Karthik");
    expect(card({ content: { from: "Karthik and family" } }).from).toBe("Karthik and family");
    expect(card(wedding).from).toBeNull();
  });
  it("work out the anniversary from the wedding date", () => {
    expect(card({ ...wedding, partnerName: "Ravi" })).toMatchObject({
      heading: "Happy 7th anniversary, Asha & Ravi", templateId: "golden-rings",
      notes: [{ text: "Together since 3 February 2020" }, { text: "2,557 days and counting" }],
    });
    expect(card({ ...wedding, event: { month: 2, day: 3, year: null } })).toMatchObject({ heading: "Happy anniversary, Asha", notes: [] });
    // On the wedding day itself there is no "0th" anniversary.
    expect(card({ ...wedding, year: 2020, occursOn: "2020-02-03" }).heading).toBe("Happy anniversary, Asha");
  });
  it("use the chosen scene only if it can be shown", () => {
    expect(sceneFor("festival", "Diwali", "gift-box")).toBe("gift-box");
    expect(sceneFor("festival", "Diwali", "not-a-scene")).toBe("festival-of-lights");
    expect(sceneFor("other", "Diwali party", null)).toBe("gift-box");
  });
});
