"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BlowReading } from "@/features/blow/detector";
import { useBlow, type MicState } from "@/features/blow/useBlow";
import { orGiveUp } from "@/features/stage/orGiveUp";
import type { StageStats } from "@/features/stage/Stage3D";
import type { QualitySettings } from "@/features/stage/quality";
import { Cake2D } from "../Cake2D";
import { Icon, ICONS } from "./parts";
import styles from "./candles.module.css";

const Cake3D = dynamic(() => orGiveUp(import("../Cake3D")), { ssr: false });

const CANDLES = 5;
const COLOURS = ["#f7a1b8", "#fbd68a", "#c4a5f0", "#9fe0bd", "#f77f9c"];
const ALL_LIT: readonly boolean[] = Array(CANDLES).fill(true);
/** One candle goes out for each of these while Hold is pressed. */
const HOLD_MS = 320;

const MIC_HINT: Record<MicState, string> = {
  idle: "The microphone only listens for your breath, right here on your device. Nothing is recorded.",
  asking: "Your browser is asking to use the microphone.",
  listening: "Take a breath and blow into your phone.",
  done: "",
  denied: "No mic, no problem. Press and hold Hold, or tap each candle.",
  unsupported: "This browser can't use the mic. Press and hold Hold, or tap each candle.",
  insecure: "The mic only works on an https link. Press and hold Hold, or tap each candle.",
  failed: "The mic didn't start. Press and hold Hold, or tap each candle.",
};

type Props = {
  quality: QualitySettings | null;
  onGiveUp: (reason: string) => void;
  /** Runs as the mic opens: a song playing over it would hide their breath. */
  onListen: () => void;
  onOut: () => void;
  /** Runs once the smoke has cleared. */
  onDone: () => void;
  testing: boolean;
};

export function Candles({ quality, onGiveUp, onListen, onOut, onDone, testing }: Props) {
  const [lit, setLit] = useState(ALL_LIT);
  const [dim, setDim] = useState(false);
  const [holding, setHolding] = useState(false);
  const [stats, setStats] = useState<StageStats | null>(null);
  const meter = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finished = useRef({ onOut, onDone });
  useEffect(() => { finished.current = { onOut, onDone }; });
  const later = (run: () => void, ms: number) => timers.current.push(setTimeout(run, ms));
  useEffect(() => {
    // The room goes dark once they've had a look at the cake.
    later(() => setDim(true), 1600);
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const putOut = useCallback((index: number) => setLit((now) => now.map((isLit, i) => isLit && i !== index)), []);
  const blowAll = () => { for (let i = 0; i < CANDLES; i++) later(() => putOut(i), i * 110); };

  // Written straight to the DOM: re-rendering React 30 times a second would cost frames.
  const onReading = useCallback((r: BlowReading) => {
    if (meter.current) meter.current.style.transform = `scaleX(${r.progress})`;
    if (readout.current) readout.current.textContent = r.calibrating ? "measuring the room" : `${r.db.toFixed(0)} dB, room ${r.floorDb.toFixed(0)} dB, pitch ${r.pitch.toFixed(2)}`;
  }, []);
  const mic = useBlow({ onBlow: blowAll, onReading });
  const stopMic = mic.stop;

  const allOut = lit.every((isLit) => !isLit);
  useEffect(() => {
    if (!allOut) return;
    // Released before any music starts: iPhones play quietly while the mic is open.
    stopMic();
    finished.current.onOut();
    const timer = setTimeout(() => finished.current.onDone(), 3600);
    return () => clearTimeout(timer);
  }, [allOut, stopMic]);

  useEffect(() => {
    if (!holding) return;
    const timer = setInterval(() => setLit((now) => { const next = now.indexOf(true); return now.map((isLit, i) => isLit && i !== next); }), HOLD_MS);
    return () => clearInterval(timer);
  }, [holding]);

  const busy = mic.state === "asking" || mic.state === "listening";
  return (
    <div className={styles.step} data-dim={dim && !allOut}>
      <div className={styles.cake} role="img" aria-label={`A birthday cake with ${lit.filter(Boolean).length} of ${CANDLES} candles lit`}>
        {quality ? <Cake3D quality={quality} lit={lit} celebrate={allOut} measure onCandle={putOut} onStats={testing ? setStats : undefined} onGiveUp={onGiveUp} age={null} /> : <Cake2D lit={lit} onCandle={putOut} age={null} />}
      </div>
      <section className={styles.card}>
        <p className={styles.over}>Make a wish</p>
        <svg className={styles.row} viewBox="0 0 100 34" aria-hidden>
          {lit.map((isLit, i) => <g key={i}><rect x={8 + i * 19} y="14" width="8" height="19" rx="2" fill={COLOURS[i]} /><path d={`M${12 + i * 19} 1q6 7 0 11-6-4 0-11z`} fill="#ffb02e" opacity={isLit ? 1 : 0} /></g>)}
        </svg>
        <h2>{allOut ? "Your wish is on its way" : "Blow out the candles"}</h2>
        {!allOut && (
          <div className={styles.ways}>
            <button className={styles.mic} disabled={busy} onClick={() => { onListen(); void mic.start(); }}><Icon d={ICONS.mic} /> {mic.state === "listening" ? "Listening" : "Microphone"}</button>
            <button className={styles.hold} data-holding={holding}
              onPointerDown={() => setHolding(true)} onPointerUp={() => setHolding(false)} onPointerLeave={() => setHolding(false)} onPointerCancel={() => setHolding(false)} onContextMenu={(e) => e.preventDefault()}
              // Keyboards and screen readers can't hold, so one press is enough for them.
              onClick={(e) => e.detail === 0 && blowAll()}
            ><Icon d={ICONS.wind} /> Hold</button>
          </div>
        )}
        {mic.state === "listening" && !allOut && <div className={styles.meter} aria-hidden><div ref={meter} /></div>}
        <p role="status" className={styles.hint}>{allOut ? "Happy birthday!" : MIC_HINT[mic.state]}</p>
        {testing && <p className={styles.hint}>Mic: <span ref={readout}>{mic.state}{mic.error && ` (${mic.error})`}</span>. {stats ? `${stats.fps.toFixed(0)} fps, ${stats.drawCalls} draws, ${stats.triangles} triangles, dpr ${stats.dpr}` : "Speed not measured"}</p>}
      </section>
    </div>
  );
}
