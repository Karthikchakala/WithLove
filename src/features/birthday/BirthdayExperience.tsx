"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BlowReading } from "@/features/blow/detector";
import { MIC_UNAVAILABLE, useBlow, type MicState } from "@/features/blow/useBlow";
import { chooseTier, QUALITY, readDevice, type QualityTier } from "@/features/stage/quality";
import { Gallery } from "@/features/gift/Gallery";
import { SongPlayer } from "@/features/gift/SongPlayer";
import { useSong } from "@/features/gift/useSong";
import { World } from "@/features/gift/World";
import type { StageStats } from "@/features/stage/Stage3D";
import { TEMPLATES } from "@/templates/registry";
import { Cake2D } from "./Cake2D";
import type { BirthdayCard } from "./card";
import styles from "./experience.module.css";

const Cake3D = dynamic(() => import("./Cake3D"), { ssr: false });

const CANDLES = 5;
const GIFT_BUTTON_MS = 20_000;
const ALL_LIT: readonly boolean[] = Array(CANDLES).fill(true);

type Phase = "start" | "candles" | "open" | "surprise";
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

type Props = {
  card: BirthdayCard;
  /** Adds mic and speed readings for checking real phones. */
  testing?: boolean;
  /** Runs on the first tap. Left out of previews, so they don't count as opened. */
  onBegin?: () => Promise<void>;
};

export function BirthdayExperience({ card, testing = false, onBegin }: Props) {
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

  const song = useSong(card.track);
  const playSong = song.play;
  const template = TEMPLATES.find((t) => t.id === card.templateId && t.load);
  // Decided when the gift opens. Without 3D, the message and photos simply appear under the cake.
  const surprise = template && tier !== "2d" ? template : null;

  const later = (run: () => void, ms: number) => timers.current.push(setTimeout(run, ms));

  const putOut = useCallback((index: number) => {
    setLit((now) => now.map((isLit, i) => isLit && i !== index));
  }, []);

  const open = useCallback((by: OpenedBy) => {
    setOpenedBy((already) => already ?? by);
    // One after another looks like breath moving across the cake.
    for (let i = 0; i < CANDLES; i++) later(() => putOut(i), i * 110);
    later(() => {
      setPhase("open");
      playSong();
    }, CANDLES * 110 + 500);
  }, [putOut, playSong]);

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
    song.unlock();
    // Fetched while they blow, so the surprise is ready.
    if (surprise) void Promise.all([import("@/templates/Gift3D"), surprise.load!()]).catch(() => {});
    // Their surprise matters more than our tracking, so a failure here is ignored.
    void onBegin?.().catch(() => {});
    later(() => setWaited(true), GIFT_BUTTON_MS);
  };

  const again = () => {
    mic.stop();
    song.reset();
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

  if (phase === "surprise" && template) {
    return <World template={template} gift={card} heading={`For you, ${card.name}`} song={song} quality={tier && tier !== "2d" ? QUALITY[tier] : null} onGiveUp={giveUp} />;
  }

  const canTap = phase === "candles" ? putOut : ignore;

  return (
    <main>
      <div className={styles.page}>
        <FloatingSprinkles />

        <header className={styles.greeting}>
          <p className={styles.date}>
            <CalendarIcon /> {card.dateLabel}
          </p>
          <h1>
            Happy birthday, <span>{card.name}!</span>
          </h1>
          <Qualities words={card.qualities} />
          <p className={styles.from}>{card.from ?? "Someone"} threw a little party just for you.</p>
        </header>

        <div className={styles.stage} role="img" aria-label={cakeLabel(card.age)}>
          {tier === "2d" && <Cake2D lit={lit} onCandle={canTap} age={card.age} />}
          {tier && tier !== "2d" && (
            <Cake3D
              quality={QUALITY[tier]}
              lit={lit}
              celebrate={phase === "open"}
              measure={phase !== "start"}
              onCandle={canTap}
              onStats={onStats}
              onGiveUp={giveUp}
              age={card.age}
            />
          )}
        </div>

        <section className={styles.actions}>
          {phase === "start" && (
            <>
              <button className={styles.primary} onClick={begin} disabled={!tier}>
                Tap to begin
              </button>
              <p>Allow the mic to blow out your candles. Nothing is recorded.</p>
            </>
          )}

          {phase === "candles" && (
            <>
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
                  <GiftIcon /> Open my gift
                </button>
              )}
              <p role="status">{openedBy ? "Whoosh!" : MIC_HINT[mic.state]}</p>
            </>
          )}

          {phase === "open" && (
            <>
              <p role="status" className={styles.message}>
                {(!surprise && card.message) || "Make a wish. This year is yours."}
              </p>
              {card.track && <SongPlayer track={card.track} song={song} />}
              {surprise && (
                <button className={styles.primary} onClick={() => setPhase("surprise")}>
                  <GiftIcon /> See your surprise
                </button>
              )}
              {!surprise && card.photos.length > 0 && (
                <button className={styles.primary} onClick={showPhotos}>
                  See your photos
                </button>
              )}
              {testing && (
                <button className={styles.primary} onClick={again}>
                  Try again
                </button>
              )}
            </>
          )}

          {testing && phase !== "start" && (
            <details className={styles.details}>
              <summary>Test details</summary>
              <p>
                Mic now: <span ref={readout}>no reading</span>
              </p>
              <Report text={report} />
            </details>
          )}
        </section>
      </div>
      {phase === "open" && !surprise && card.photos.length > 0 && <Gallery id="photos" photos={card.photos} />}
    </main>
  );
}

const ignore = () => {};

const showPhotos = () =>
  document.getElementById("photos")?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });

const cakeLabel = (age: number | null) =>
  age === null ? "A birthday cake with five candles" : `A birthday cake with five candles and balloons showing ${age}`;

/** Swaps the word every couple of seconds. */
function Qualities({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (words.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % words.length), 2400);
    return () => clearInterval(timer);
  }, [words]);
  return (
    <p className={styles.qualities}>
      for being so{" "}
      <span key={index} className={styles.word}>
        {words[index]}
      </span>
    </p>
  );
}

/** Position, tilt, colour and drift of each background sprinkle, spread around the edges. */
const SPRINKLES = [
  [12, 7, 20, "#f4a6b7", 7], [72, 10, 8, "#a9e6c6", 9], [88, 21, 88, "#a9e6c6", 8], [20, 36, -45, "#c9b3f2", 10],
  [62, 33, -62, "#f79a94", 8], [94, 48, -28, "#f8dc92", 9], [7, 58, -14, "#f8dc92", 7], [84, 73, 18, "#f4a6b7", 10],
  [5, 82, 60, "#c9b3f2", 9], [95, 88, 80, "#f38cab", 8],
] as const;

function FloatingSprinkles() {
  return (
    <div className={styles.sprinkles} aria-hidden>
      {SPRINKLES.map(([left, top, tilt, colour, seconds], i) => (
        <i
          key={i}
          style={{ left: `${left}%`, top: `${top}%`, rotate: `${tilt}deg`, background: colour, animationDuration: `${seconds}s` }}
        />
      ))}
    </div>
  );
}

const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinejoin: "round", "aria-hidden": true } as const;

const GiftIcon = () => (
  <svg {...icon}>
    <path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C9 8 7 7 7 5s4-3 5 3c1-6 5-5 5-3s-2 3-5 3z" />
  </svg>
);

const CalendarIcon = () => (
  <svg {...icon} width={16} height={16}>
    <path d="M4 5h16v16H4zM4 10h16M8 2v5M16 2v5" />
  </svg>
);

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
