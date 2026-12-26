"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BlowReading } from "@/features/blow/detector";
import { MIC_UNAVAILABLE, useBlow, type MicState } from "@/features/blow/useBlow";
import { Cake2D } from "@/features/stage/Cake2D";
import { chooseTier, QUALITY, readDevice, type QualityTier } from "@/features/stage/quality";
import type { StageStats } from "@/features/stage/Stage3D";
import styles from "./blow.module.css";

const Cake3D = dynamic(() => import("@/features/stage/Cake3D"), { ssr: false });

const CANDLES = 5;
const GIFT_BUTTON_MS = 20_000;
const ALL_LIT: readonly boolean[] = Array(CANDLES).fill(true);

type Phase = "start" | "candles" | "open";
type OpenedBy = "blow" | "tapping candles" | "gift button";

const MIC_HINT: Record<MicState, string> = {
  idle: "",
  asking: "Your browser is asking to use the mic.",
  listening: "Take a breath and blow into your phone, or tap each candle.",
  done: "",
  denied: "No mic, no problem. Tap the candles or open your gift.",
  unsupported: "This browser can't use the mic. Tap the candles or open your gift.",
  insecure: "The mic only works on an https link. Tap the candles or open your gift.",
  failed: "The mic didn't start. Tap the candles or open your gift.",
};

export function BlowTest() {
  const [device, setDevice] = useState<ReturnType<typeof readDevice> | null>(null);
  const [tier, setTier] = useState<QualityTier | null>(null);
  const [phase, setPhase] = useState<Phase>("start");
  const [lit, setLit] = useState(ALL_LIT);
  const [waited, setWaited] = useState(false);
  const [openedBy, setOpenedBy] = useState<OpenedBy | null>(null);
  const [gaveUp, setGaveUp] = useState<string | null>(null);
  const [stats, setStats] = useState<StageStats | null>(null);
  const meter = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const peak = useRef<{ db: number; floorDb: number; pitch: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lowestFps = useRef<number | null>(null);

  useEffect(() => {
    const found = readDevice();
    const forced = new URLSearchParams(location.search).get("quality");
    setDevice(found);
    setTier(forced && forced in QUALITY ? (forced as QualityTier) : chooseTier(found));
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const later = (run: () => void, ms: number) => timers.current.push(setTimeout(run, ms));

  const putOut = useCallback((index: number) => {
    setLit((now) => now.map((isLit, i) => isLit && i !== index));
  }, []);

  const open = useCallback((by: OpenedBy) => {
    setOpenedBy((already) => already ?? by);
    // One after another looks like breath moving across the cake.
    for (let i = 0; i < CANDLES; i++) later(() => putOut(i), i * 110);
    later(() => setPhase("open"), CANDLES * 110 + 500);
  }, [putOut]);

  // Written straight to the DOM: re-rendering React 30 times a second would cost frames.
  const onReading = useCallback((r: BlowReading) => {
    if (meter.current) meter.current.style.transform = `scaleX(${r.progress})`;
    if (readout.current) {
      readout.current.textContent = r.calibrating
        ? "measuring the room"
        : `${r.db.toFixed(0)} dB, room ${r.floorDb.toFixed(0)} dB, pitch ${r.pitch.toFixed(2)}`;
    }
    if (!r.calibrating && (!peak.current || r.db > peak.current.db)) {
      peak.current = { db: r.db, floorDb: r.floorDb, pitch: r.pitch };
    }
  }, []);

  const mic = useBlow({ onBlow: () => open("blow"), onReading });
  const allOut = lit.every((isLit) => !isLit);
  const stopMic = mic.stop;

  useEffect(() => {
    if (phase === "candles" && allOut && !openedBy) {
      stopMic();
      open("tapping candles");
    }
  }, [phase, allOut, openedBy, open, stopMic]);

  const begin = () => {
    setPhase("candles");
    void mic.start();
    later(() => setWaited(true), GIFT_BUTTON_MS);
  };

  const again = () => {
    mic.stop();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    peak.current = null;
    lowestFps.current = null;
    setLit(ALL_LIT);
    setWaited(false);
    setOpenedBy(null);
    setPhase("start");
  };

  const giveUp = useCallback((reason: string) => {
    setGaveUp(reason);
    setTier("2d");
  }, []);

  const onStats = useCallback((s: StageStats) => {
    lowestFps.current = Math.min(lowestFps.current ?? s.fps, s.fps);
    setStats(s);
  }, []);

  const showGift = phase === "candles" && !openedBy && (waited || MIC_UNAVAILABLE.includes(mic.state));

  const report = () =>
    [
      `Opened by: ${openedBy ?? "not yet"}`,
      `Mic: ${mic.state}${mic.error ? ` (${mic.error})` : ""}, ${mic.sampleRate ?? "no"} Hz`,
      peak.current
        ? `Loudest: ${peak.current.db.toFixed(0)} dB, room ${peak.current.floorDb.toFixed(0)} dB, pitch ${peak.current.pitch.toFixed(2)}`
        : "Loudest: nothing heard",
      `Graphics: ${tier}${gaveUp ? ` (switched: ${gaveUp})` : ""}, GPU ${device?.gpu}`,
      stats
        ? `Speed: ${stats.fps.toFixed(0)} fps, lowest ${lowestFps.current?.toFixed(0)}, dpr ${stats.dpr}, ${stats.drawCalls} draws, ${stats.triangles} triangles`
        : "Speed: not measured",
      `Screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}, ${device?.cores ?? "?"} cores, ${device?.memoryGb ?? "?"} GB`,
      `Secure: ${isSecureContext}`,
      `Browser: ${navigator.userAgent}`,
    ].join("\n");

  return (
    <main className={styles.page}>
      <div className={styles.stage}>
        {tier === "2d" && <Cake2D lit={lit} onCandle={phase === "candles" ? putOut : () => {}} />}
        {tier && tier !== "2d" && (
          <Cake3D
            quality={QUALITY[tier]}
            lit={lit}
            celebrate={phase === "open"}
            measure={phase !== "start"}
            onCandle={phase === "candles" ? putOut : () => {}}
            onStats={onStats}
            onGiveUp={giveUp}
          />
        )}
      </div>

      <section className={styles.panel}>
        {phase === "start" && (
          <>
            <h1>Blow out the candles</h1>
            <p>Allow the mic when asked, then blow. Nothing is recorded.</p>
            <button className={styles.primary} onClick={begin} disabled={!tier}>
              Tap to begin
            </button>
          </>
        )}

        {phase === "candles" && (
          <>
            <p role="status">{openedBy ? "Whoosh!" : MIC_HINT[mic.state]}</p>
            {mic.state === "listening" && (
              <div className={styles.meter} aria-hidden>
                <div ref={meter} />
              </div>
            )}
            {showGift && (
              <button
                className={`${styles.primary} ${styles.appear}`}
                onClick={() => {
                  mic.stop();
                  open("gift button");
                }}
              >
                Open Gift
              </button>
            )}
          </>
        )}

        {phase === "open" && (
          <>
            <h1>Your gift is open</h1>
            <p role="status">Opened by {openedBy}. The real card will appear here.</p>
            <button className={styles.primary} onClick={again}>
              Try again
            </button>
          </>
        )}

        {phase !== "start" && (
          <details className={styles.details}>
            <summary>Test details</summary>
            <p>
              Mic now: <span ref={readout}>no reading</span>
            </p>
            <Report text={report} />
          </details>
        )}
      </section>
    </main>
  );
}

function Report({ text }: { text: () => string }) {
  const [shown, setShown] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        className={styles.secondary}
        onClick={async () => {
          const latest = text();
          setShown(latest);
          try {
            await navigator.clipboard.writeText(latest);
            setCopied(true);
          } catch {
            // Some in-app browsers block copying; the text below can be selected by hand.
            setCopied(false);
          }
        }}
      >
        Copy results
      </button>
      {shown && (
        <>
          <p role="status">{copied ? "Copied." : "Couldn't copy. Select the text below."}</p>
          <pre className={styles.report}>{shown}</pre>
        </>
      )}
    </>
  );
}
