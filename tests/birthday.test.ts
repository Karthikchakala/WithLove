import { describe, expect, it } from "vitest";
import { ageOnCard, toBirthdayCard } from "@/features/birthday/card";
import { readSteps, stepsDraft } from "@/features/events/BirthdayFields";
import { birthdaySteps } from "@/features/events/schema";
import * as shapes from "@/features/birthday/geometry";

const row = {
  year: 2026,
  content: {},
  friend: { name: "Karthik", nickname: null },
  event: { month: 11, day: 1, year: 2004 },
};

describe("age on the card", () => {
  it("comes from the stored birth year and the card's year", () => {
    expect(toBirthdayCard(row).age).toBe(22);
    expect(toBirthdayCard({ ...row, year: 2027 }).age).toBe(23);
  });
  it("is left out when the birth year is unknown or makes no sense", () => {
    expect(ageOnCard(null, 2026)).toBeNull();
    expect(ageOnCard(2026, 2026)).toBeNull();
    expect(ageOnCard(2030, 2026)).toBeNull();
  });
  it("never sends the birth year to the browser", () => {
    expect(JSON.stringify(toBirthdayCard(row))).not.toContain("2004");
  });
});

describe("card content", () => {
  it("prefers the nickname and formats the date, including 29 February", () => {
    const card = toBirthdayCard({ ...row, friend: { name: "Karthik", nickname: "Kar" }, event: { month: 2, day: 29, year: null } });
    expect([card.name, card.dateLabel]).toEqual(["Kar", "February 29"]);
  });
  it("falls back safely when saved content is missing or malformed", () => {
    for (const content of [null, {}, { from: 5, qualities: [], message: "" }]) {
      const card = toBirthdayCard({ ...row, content });
      expect(card.qualities.length).toBeGreaterThan(0);
      expect([card.from, card.message]).toEqual([null, null]);
    }
  });
});

describe("birthday steps", () => {
  const typed = {
    loves: "Your laugh\n\n  You always call  ", story: "We met.\nIt rained.\n\n\nThen Goa.", wishes: "", places: "Goa: at 5:30, sunrise\nCanteen",
    keepTitle: "Dinner", keepDate: { day: "16", month: "1", year: "2027" },
  };
  it("splits typed text into lines, chapters and places, and shows it again unchanged", () => {
    const saved = birthdaySteps.parse(readSteps(typed));
    expect(saved).toEqual({
      loves: ["Your laugh", "You always call"], story: ["We met.\nIt rained.", "Then Goa."], wishes: [],
      places: [{ name: "Goa", note: "at 5:30, sunrise" }, { name: "Canteen", note: null }],
      keep: { title: "Dinner", date: { day: 16, month: 1, year: 2027 } },
    });
    expect(birthdaySteps.parse(readSteps(stepsDraft(saved)))).toEqual(saved);
  });
  it("explains a date to keep that is only half filled in", () => {
    const problems = (change: object) => birthdaySteps.safeParse(readSteps({ ...typed, ...change })).error?.issues.map((i) => i.path.join("."));
    expect(problems({ keepDate: { day: "", month: "", year: "" } })).toContain("keep.date.day");
    expect(problems({ keepTitle: "" })).toEqual(["keep.title"]);
    expect(problems({ keepTitle: "", keepDate: { day: "", month: "", year: "" } })).toBeUndefined();
  });
  it("fills gaps kindly, and leaves out steps that need the owner's own words", () => {
    const card = toBirthdayCard({ ...row, content: { qualities: ["brave"] } });
    expect(card.loves).toEqual(["You're so brave"]);
    expect(card.wishes.length).toBeGreaterThan(0);
    expect([card.story, card.places]).toEqual([[], []]);
    expect(card.keep).toEqual({ title: "Your birthday", year: 2026, month: 11, day: 1 });
    expect(new Date(card.opensAt).toISOString()).toBe("2026-10-31T18:30:00.000Z");
  });
});

describe("cake shapes", () => {
  const all = {
    stand: shapes.standGeometry(96), lower: shapes.tierGeometry(1.3, 0.86, 96), drip: shapes.dripGeometry(1, 384),
    meringue: shapes.meringueGeometry(48), macaron: shapes.macaronGeometry(38), heart: shapes.heartGeometry(48), candle: shapes.candleGeometry(18),
    ...Object.fromEntries([..."0123456789"].map((d) => [d, shapes.digitGeometry(d, 64)])),
  };
  it.each(Object.entries(all))("%s has no broken points", (_, geometry) => {
    for (const name of ["position", "normal"]) {
      expect([...geometry.getAttribute(name).array].every(Number.isFinite)).toBe(true);
    }
  });
});
