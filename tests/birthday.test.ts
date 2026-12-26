import { describe, expect, it } from "vitest";
import { ageOnCard, toBirthdayCard } from "@/features/birthday/card";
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
