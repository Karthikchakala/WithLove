import { describe, expect, it } from "vitest";
import { BlowDetector } from "@/features/blow/detector";

const RATE = 48_000;
const SIZE = 2048;
const STEP_MS = 33;

type Sound = (t: number) => number;

function random(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
}
const white = (level: number, seed = 7): Sound => {
  const next = random(seed);
  return () => next() * level;
};
/** Air on a mic: noise with most of its energy in the low rumble. */
const wind = (level: number): Sound => {
  const next = random(3);
  let low = 0;
  return () => {
    low = low * 0.97 + next() * 0.24;
    return (low + next() * 0.15) * level;
  };
};
/** A voiced vowel: a buzz at the speaker's pitch with harmonics, plus breath. */
const voice = (hz: number, level: number): Sound => {
  const breath = random(5);
  return (t) => {
    let sum = 0;
    for (let h = 1; h <= 12; h++) sum += Math.sin(2 * Math.PI * hz * h * t) / h;
    return (sum * 0.6 + breath() * 0.05) * level;
  };
};
const quiet = white(0.002);

function listen(parts: [sound: Sound, ms: number][], rate = RATE) {
  const detector = new BlowDetector();
  let clock = 0;
  let reading;
  for (const [sound, ms] of parts) {
    for (let at = 0; at < ms; at += STEP_MS) {
      const samples = Float32Array.from({ length: SIZE }, (_, i) => sound(clock + i / rate));
      reading = detector.process(samples, rate, STEP_MS);
      clock += STEP_MS / 1000;
    }
  }
  return reading!;
}

describe("BlowDetector", () => {
  it.each([44_100, 48_000, 16_000])("detects blowing at %i Hz", (rate) => {
    expect(listen([[quiet, 600], [wind(0.4), 500]], rate).blown).toBe(true);
  });
  it("detects hissy blowing from mics that filter out low rumble", () => {
    expect(listen([[quiet, 600], [white(0.3), 500]]).blown).toBe(true);
  });
  it("detects someone who is already blowing when the mic opens", () => {
    expect(listen([[wind(0.4), 1200]]).blown).toBe(true);
  });
  it.each([100, 140, 220, 320])("ignores a %i Hz voice", (hz) => {
    expect(listen([[quiet, 600], [voice(hz, 0.4), 2000]]).blown).toBe(false);
  });
  it("ignores short bumps and claps", () => {
    const bumps: [Sound, number][] = Array.from({ length: 6 }, () => [
      [white(0.6), 66] as [Sound, number],
      [quiet, 300] as [Sound, number],
    ]).flat();
    expect(listen([[quiet, 600], ...bumps]).blown).toBe(false);
  });
  it("ignores steady room noise such as a fan", () => {
    expect(listen([[white(0.03), 4000]]).blown).toBe(false);
  });
  it("ignores silence", () => {
    expect(listen([[() => 0, 2000]]).blown).toBe(false);
  });
  it("doesn't count a frozen tab as a long blow", () => {
    const detector = new BlowDetector();
    const loud = white(0.4);
    const samples = Float32Array.from({ length: SIZE }, () => loud(0));
    for (let i = 0; i < 20; i++) detector.process(new Float32Array(SIZE), RATE, STEP_MS);
    expect(detector.process(samples, RATE, 5000).blown).toBe(false);
  });
});
