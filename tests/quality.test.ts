import { describe, expect, it } from "vitest";
import { chooseTier, QualityGovernor } from "@/features/stage/quality";

const phone = { webgl: true, reducedMotion: false, touch: true, memoryGb: 6, cores: 8 };

describe("chooseTier", () => {
  it("sorts devices", () => {
    expect(chooseTier({ ...phone, touch: false, memoryGb: 8 })).toBe("high");
    expect(chooseTier(phone)).toBe("medium");
    expect(chooseTier({ ...phone, memoryGb: 2 })).toBe("low");
    expect(chooseTier({ ...phone, memoryGb: undefined, cores: undefined })).toBe("medium");
  });
  it("uses 2D without WebGL or when less motion is requested", () => {
    expect(chooseTier({ ...phone, webgl: false })).toBe("2d");
    expect(chooseTier({ ...phone, reducedMotion: true })).toBe("2d");
  });
});

/** Runs for some seconds on a device whose speed depends on the resolution. */
function run(governor: QualityGovernor, seconds: number, fpsAt: (dpr: number) => number) {
  const actions: string[] = [];
  for (let ms = 0; ms < seconds * 1000; ) {
    const dt = 1000 / fpsAt(governor.dpr);
    const action = governor.frame(dt);
    if (action) actions.push(action);
    ms += dt;
  }
  return actions;
}

describe("QualityGovernor", () => {
  it("leaves a smooth device alone", () => {
    const g = new QualityGovernor(2);
    expect(run(g, 20, () => 60)).toEqual([]);
    expect(g.dpr).toBe(2);
  });
  it("lowers resolution until it is smooth, then stops", () => {
    const g = new QualityGovernor(1.5);
    run(g, 30, (dpr) => Math.min(60, 60 / dpr ** 2));
    expect(g.dpr).toBe(1);
  });
  it("keeps sharpness when battery saver caps the screen at 30fps", () => {
    const g = new QualityGovernor(1.5);
    expect(run(g, 30, () => 30)).toEqual(["lower-dpr"]);
    expect(g.dpr).toBe(1.25);
  });
  it("falls back to 2D when nothing helps", () => {
    expect(run(new QualityGovernor(1), 30, () => 10)).toContain("use-2d");
  });
  it("ignores the gap after a hidden tab", () => {
    const g = new QualityGovernor(1.5);
    for (let i = 0; i < 10; i++) expect(g.frame(5000)).toBeNull();
  });
});
