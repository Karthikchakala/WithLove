import { describe, expect, it } from "vitest";
import { eventInput } from "@/features/events/schema";
import { availableTemplates, TEMPLATES } from "@/templates/registry";

const friendId = "7f1b6a52-6a8e-4a55-9a0e-0d3a3b1f2c11";
const birthday = { kind: "birthday", title: "Birthday", friendId, month: 2, day: 29, year: null };
const party = {
  kind: "function", title: "Diwali", functionType: "festival", repeatsYearly: false, month: 10, day: 29, year: 2027,
};
const valid = (input: unknown) => eventInput.safeParse(input).success;

describe("event form", () => {
  it("accepts each kind with its own fields", () => {
    expect(valid(birthday)).toBe(true);
    expect(valid(party)).toBe(true);
    expect(
      valid({ ...birthday, kind: "anniversary", partnerFriendId: null, partnerName: "Asha", year: 2020 }),
    ).toBe(true);
  });
  it("rejects fields from another kind", () => {
    expect(valid({ ...birthday, functionType: "festival" })).toBe(false);
    expect(valid({ ...party, friendId })).toBe(false);
  });
  it("rejects impossible dates and one-time events without a year", () => {
    expect(valid({ ...birthday, year: 2001 })).toBe(false);
    expect(valid({ ...birthday, month: 4, day: 31 })).toBe(false);
    expect(valid({ ...party, year: null })).toBe(false);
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
