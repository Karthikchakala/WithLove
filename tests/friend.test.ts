import { expect, it } from "vitest";
import { clockError } from "@/app/c/clock";
import { orGiveUp } from "@/features/stage/orGiveUp";

const HOUR = 3_600_000;

it("corrects a phone whose clock is wrong, but not one whose page was slow to arrive", () => {
  const real = Date.parse("2027-03-13T23:00:00+05:30");
  const midnight = real + HOUR;
  for (const wrong of [2 * HOUR, -5 * HOUR]) {
    const phone = real + wrong;
    // Still an hour to go, whatever the phone says.
    expect(midnight - (phone - clockError(real, phone))).toBe(HOUR);
  }
  expect(clockError(real, real + 20_000)).toBe(0);
  expect(clockError(real, real - 5_000)).toBe(0);
});

it("swaps in a fallback when a 3D part can't be downloaded", async () => {
  const Cake = () => null;
  expect((await orGiveUp(Promise.resolve({ default: Cake }))).default).toBe(Cake);
  const missing = await orGiveUp(Promise.reject<{ default: typeof Cake }>(new Error("offline")));
  expect(missing.default).toBeTypeOf("function");
});
