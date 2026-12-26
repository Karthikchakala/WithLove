"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BlowDetector, type BlowReading } from "./detector";

export type MicState =
  | "idle"
  | "asking"
  | "listening"
  | "done"
  | "denied"
  | "unsupported"
  | "insecure"
  | "failed";

/** States where blowing can't work, so the gift button should appear straight away. */
export const MIC_UNAVAILABLE: readonly MicState[] = ["denied", "unsupported", "insecure", "failed"];

type Options = {
  onBlow: () => void;
  /** Called on every reading. Update the DOM directly here; don't set React state. */
  onReading?: (reading: BlowReading) => void;
};

/** Opens the mic, listens for a blow, then releases the mic. Audio is never recorded or sent anywhere. */
export function useBlow({ onBlow, onReading }: Options) {
  const [state, setState] = useState<MicState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [sampleRate, setSampleRate] = useState<number | null>(null);
  const release = useRef<() => void>(() => {});
  const session = useRef(0);
  const callbacks = useRef({ onBlow, onReading });

  useEffect(() => {
    callbacks.current = { onBlow, onReading };
  });

  const stop = useCallback(() => {
    session.current++;
    release.current();
    release.current = () => {};
  }, []);

  useEffect(() => stop, [stop]);

  /** Must be called from a tap or click, or iPhones keep audio locked. */
  const start = useCallback(async () => {
    stop();
    const mine = session.current;
    setError(null);

    if (!window.isSecureContext) return setState("insecure");
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) return setState("unsupported");

    setState("asking");
    let context: AudioContext | undefined;
    let stream: MediaStream | undefined;
    let frame = 0;
    const cleanUp = () => {
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== "closed") void context.close();
    };
    release.current = cleanUp;

    try {
      // Created before any await so it still counts as part of the tap.
      context = new AudioContext();
      const resumed = context.resume();
      stream = await navigator.mediaDevices.getUserMedia({
        // Voice clean-up would filter out exactly the sound we want.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (mine !== session.current) return cleanUp();
      await resumed;
      if (mine !== session.current) return cleanUp();

      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const detector = new BlowDetector();
      const rate = context.sampleRate;
      setSampleRate(rate);
      setState("listening");

      let last = performance.now();
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        // About 30 readings a second is plenty and leaves the frame budget to the 3D scene.
        if (now - last < 30) return;
        analyser.getFloatTimeDomainData(samples);
        const reading = detector.process(samples, rate, now - last);
        last = now;
        callbacks.current.onReading?.(reading);
        if (reading.blown) {
          // Release the mic before any music starts: iPhones play quietly while it's open.
          stop();
          setState("done");
          callbacks.current.onBlow();
        }
      };
      frame = requestAnimationFrame(tick);
    } catch (cause) {
      cleanUp();
      if (mine !== session.current) return;
      const name = cause instanceof Error ? cause.name : "UnknownError";
      setError(name);
      setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "failed");
    }
  }, [stop]);

  return { state, error, sampleRate, start, stop };
}
