/**
 * Decides whether someone is blowing into the mic.
 *
 * Blowing is loud, noisy and sustained. Loudness alone would also fire on talking
 * or music, so we also check for pitch: voices repeat 80-400 times a second,
 * rushing air doesn't. Pure logic, no browser APIs, so it can be unit tested.
 */
export const BLOW = {
  calibrationMs: 500,
  /** How long blowing must last. */
  sustainMs: 250,
  /** Required loudness above the room's background noise. */
  aboveFloorDb: 12,
  /** Never fire on anything quieter than this. */
  minDb: -42,
  /** Someone may already be blowing during calibration, so cap the noise floor. */
  maxFloorDb: -34,
  /** 0 = pure noise, 1 = perfectly repeating. Speech usually sits above this. */
  maxPitch: 0.5,
} as const;

export type BlowReading = {
  db: number;
  floorDb: number;
  pitch: number;
  /** 0-1, how close to a completed blow. */
  progress: number;
  calibrating: boolean;
  blown: boolean;
};

const SILENCE_DB = -100;

export function loudnessDb(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  const rms = Math.sqrt(sum / samples.length);
  return rms > 0 ? Math.max(SILENCE_DB, 20 * Math.log10(rms)) : SILENCE_DB;
}

/** Strongest repetition in the 80-400 Hz range, from 0 to 1. */
export function pitchStrength(samples: Float32Array, sampleRate: number): number {
  // Averaging down to ~12 kHz keeps this cheap enough to run every frame on a phone.
  const step = Math.max(1, Math.round(sampleRate / 12_000));
  const rate = sampleRate / step;
  const length = Math.floor(samples.length / step);
  const x = new Float32Array(length);
  let previous = 0;
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (let j = 0; j < step; j++) sum += samples[i * step + j]!;
    const value = sum / step;
    // Differencing removes the low rumble of wind, which otherwise looks like a slow repeat.
    x[i] = i === 0 ? 0 : value - previous;
    previous = value;
  }

  const minLag = Math.floor(rate / 400);
  const maxLag = Math.min(Math.ceil(rate / 80), length >> 1);
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let product = 0;
    let energyA = 0;
    let energyB = 0;
    for (let i = 0; i < length - lag; i++) {
      const a = x[i]!;
      const b = x[i + lag]!;
      product += a * b;
      energyA += a * a;
      energyB += b * b;
    }
    const energy = Math.sqrt(energyA * energyB);
    if (energy > 0) best = Math.max(best, product / energy);
  }
  return best;
}

export class BlowDetector {
  private elapsed = 0;
  private heldMs = 0;
  private blown = false;
  private floorDb: number = BLOW.maxFloorDb;
  private calibration: number[] = [];

  process(samples: Float32Array, sampleRate: number, dtMs: number): BlowReading {
    // A stalled tab must not count as one very long blow.
    const dt = Math.min(dtMs, 100);
    const db = loudnessDb(samples);
    this.elapsed += dt;

    const calibrating = this.elapsed <= BLOW.calibrationMs;
    let pitch = 0;

    if (calibrating) {
      // Some phones deliver digital silence while the mic warms up.
      if (db > SILENCE_DB) this.calibration.push(db);
    } else {
      if (this.calibration.length > 0) {
        const sorted = this.calibration.sort((a, b) => a - b);
        this.floorDb = Math.min(sorted[sorted.length >> 1]!, BLOW.maxFloorDb);
        this.calibration = [];
      }
      const loud = db > Math.max(this.floorDb + BLOW.aboveFloorDb, BLOW.minDb);
      if (loud) pitch = pitchStrength(samples, sampleRate);

      if (loud && pitch < BLOW.maxPitch) this.heldMs += dt;
      else this.heldMs = Math.max(0, this.heldMs - dt * 2);

      if (this.heldMs >= BLOW.sustainMs) this.blown = true;
    }

    return {
      db,
      floorDb: this.floorDb,
      pitch,
      progress: this.blown ? 1 : Math.min(1, this.heldMs / BLOW.sustainMs),
      calibrating,
      blown: this.blown,
    };
  }
}
