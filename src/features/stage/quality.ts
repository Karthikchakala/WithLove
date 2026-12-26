export type QualityTier = "high" | "medium" | "low" | "2d";

export type QualitySettings = {
  tier: QualityTier;
  /** Upper limit on rendered pixels per CSS pixel. The biggest single cost on phones. */
  maxDpr: number;
  antialias: boolean;
  /** Multiplies particle counts (confetti, smoke, sprinkles). */
  particles: number;
  /** Segments around round shapes. */
  segments: number;
};

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: { tier: "high", maxDpr: 2, antialias: true, particles: 1, segments: 48 },
  medium: { tier: "medium", maxDpr: 1.5, antialias: true, particles: 0.6, segments: 32 },
  low: { tier: "low", maxDpr: 1, antialias: false, particles: 0.35, segments: 20 },
  "2d": { tier: "2d", maxDpr: 1, antialias: false, particles: 0, segments: 0 },
};

export type DeviceHints = {
  webgl: boolean;
  reducedMotion: boolean;
  touch: boolean;
  /** Not reported by Safari or Firefox. */
  memoryGb?: number;
  cores?: number;
};

/** A first guess only; the governor corrects it from real frame times. */
export function chooseTier(device: DeviceHints): QualityTier {
  if (!device.webgl || device.reducedMotion) return "2d";
  if ((device.memoryGb ?? 8) <= 3 || (device.cores ?? 8) <= 3) return "low";
  if (device.touch || (device.memoryGb ?? 8) <= 4 || (device.cores ?? 8) <= 4) return "medium";
  return "high";
}

export function readDevice(): DeviceHints & { gpu: string } {
  const { webgl, gpu } = probeWebgl();
  return {
    webgl,
    gpu,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    touch: matchMedia("(pointer: coarse)").matches,
    memoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency,
  };
}

function probeWebgl(): { webgl: boolean; gpu: string } {
  try {
    const gl = document
      .createElement("canvas")
      // Refuses software rendering, which would run at a few frames a second.
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return { webgl: false, gpu: "none" };
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { webgl: true, gpu };
  } catch {
    return { webgl: false, gpu: "none" };
  }
}

const WINDOW_MS = 1000;
const SMOOTH_FPS = 50;
const UNUSABLE_FPS = 20;
const MIN_DPR = 0.75;
const DPR_STEP = 0.25;

/**
 * Watches real frame times and lowers resolution when the device can't keep up.
 * It only ever steps down, so quality never visibly flickers back and forth.
 */
export class QualityGovernor {
  dpr: number;
  fps = 0;
  private frames = 0;
  private elapsed = 0;
  private slowWindows = 0;
  private fpsBeforeStep: number | null = null;
  private capped = false;

  constructor(startDpr: number) {
    this.dpr = startDpr;
  }

  /** Feed one frame. Returns an instruction when something should change. */
  frame(dtMs: number): "lower-dpr" | "use-2d" | null {
    // A long gap means the tab was hidden, not that the device is slow.
    if (dtMs > 500) {
      this.frames = this.elapsed = 0;
      return null;
    }
    this.frames++;
    this.elapsed += dtMs;
    if (this.elapsed < WINDOW_MS) return null;

    this.fps = (this.frames * 1000) / this.elapsed;
    this.frames = this.elapsed = 0;

    if (this.fps >= SMOOTH_FPS) {
      this.slowWindows = 0;
      this.fpsBeforeStep = null;
      return null;
    }
    // Two slow seconds in a row, so one hiccup changes nothing.
    if (++this.slowWindows < 2) return null;
    this.slowWindows = 0;

    // Fewer pixels didn't help: probably a 30fps battery-saver cap, so keep the sharpness.
    if (this.fpsBeforeStep !== null && this.fps < this.fpsBeforeStep * 1.1) this.capped = true;

    if (this.dpr > MIN_DPR && !this.capped) {
      this.fpsBeforeStep = this.fps;
      this.dpr = Math.max(MIN_DPR, this.dpr - DPR_STEP);
      return "lower-dpr";
    }
    return this.fps < UNUSABLE_FPS ? "use-2d" : null;
  }
}
