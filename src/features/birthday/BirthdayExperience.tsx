"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Backdrop } from "@/components/Backdrop";
import { useSong } from "@/features/gift/useSong";
import { chooseTier, QUALITY, readDevice, type QualityTier } from "@/features/stage/quality";
import { TEMPLATES } from "@/templates/registry";
import { Cake2D } from "./Cake2D";
import type { BirthdayCard } from "./card";
import styles from "./experience.module.css";
import { Journey } from "./steps/Journey";
import { Icon, ICONS } from "./steps/parts";

const Cake3D = dynamic(() => import("./Cake3D"), { ssr: false });
const ALL_LIT: readonly boolean[] = Array(5).fill(true);

type Props = {
  card: BirthdayCard;
  /** Adds mic and speed readings for checking real phones. */
  testing?: boolean;
  /** Runs on the first tap. Left out of previews, so they don't count as opened. */
  onBegin?: () => Promise<void>;
};

/** The front of the gift: their cake, their age, and one button. */
export function BirthdayExperience({ card, testing = false, onBegin }: Props) {
  const [tier, setTier] = useState<QualityTier | null>(null);
  const [open, setOpen] = useState(false);
  const song = useSong(card.track);
  useEffect(() => {
    const forced = new URLSearchParams(location.search).get("quality");
    setTier(forced && forced in QUALITY ? (forced as QualityTier) : chooseTier(readDevice()));
  }, []);
  const giveUp = useCallback(() => setTier("2d"), []);

  const begin = () => {
    setOpen(true);
    song.unlock();
    // Fetched while they read, so the surprise is ready.
    const surprise = TEMPLATES.find((t) => t.id === card.templateId);
    if (surprise?.load && tier !== "2d") void Promise.all([import("@/templates/Gift3D"), surprise.load()]).catch(() => {});
    // Their gift matters more than our tracking, so a failure here is ignored.
    void onBegin?.().catch(() => {});
  };
  const restart = () => {
    song.reset();
    setOpen(false);
  };

  if (open && tier) return <Journey card={card} tier={tier} song={song} onGiveUp={giveUp} onRestart={restart} testing={testing} />;

  return (
    <main className={styles.page}>
      <Backdrop balloons={6} />
      <FloatingSprinkles />
      <header className={styles.greeting}>
        <p className={styles.date}><Icon d={ICONS.calendar} size={16} /> {card.dateLabel}</p>
        <h1>Happy birthday, <span>{card.name}!</span></h1>
        <Qualities words={card.qualities} />
        <p className={styles.from}>{card.from ?? "Someone"} threw a little party just for you.</p>
      </header>
      <div className={styles.stage} role="img" aria-label={cakeLabel(card.age)}>
        {tier === "2d" && <Cake2D lit={ALL_LIT} onCandle={ignore} age={card.age} />}
        {tier && tier !== "2d" && <Cake3D quality={QUALITY[tier]} lit={ALL_LIT} celebrate={false} measure={false} onCandle={ignore} onGiveUp={giveUp} age={card.age} />}
      </div>
      <section className={styles.actions}>
        <CountingDown to={card.opensAt} />
        <button className={styles.primary} onClick={begin} disabled={!tier}><Icon d={ICONS.gift} /> Open my gift</button>
      </section>
    </main>
  );
}

const ignore = () => {};

/** Only seen when the gift is opened or previewed before the day. */
function CountingDown({ to }: { to: number }) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((to - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [to]);
  if (left === 0) return null;
  const parts = [["Days", Math.floor(left / 86_400)], ["Hours", Math.floor(left / 3600) % 24], ["Min", Math.floor(left / 60) % 60], ["Sec", left % 60]] as const;
  return (
    <div className={styles.countdown}>
      <p>Counting down</p>
      <dl>{parts.map(([label, value]) => <div key={label}><dd>{String(value).padStart(2, "0")}</dd><dt>{label}</dt></div>)}</dl>
    </div>
  );
}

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
