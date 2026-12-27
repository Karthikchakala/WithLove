"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "@/components/Brand";
import { Party } from "@/components/Party";
import type { useSong } from "@/features/gift/useSong";
import { QUALITY, type QualityTier } from "@/features/stage/quality";
import type { BirthdayCard } from "../card";
import { onStepChange, stepBack, stepForward } from "../stepHistory";
import { isBirthdayMusic } from "../music";
import { Candles } from "./Candles";
import { FinalWish } from "./FinalWish";
import { Letter } from "./Letter";
import { Confetti, Icon, ICONS, type IconName } from "./parts";
import { PhotoBooth } from "./PhotoBooth";
import { SongDeck } from "./SongDeck";
import styles from "./steps.module.css";

type Step = { id: string; label: string; icon: IconName; tint: string; tint2: string; show: () => ReactNode };
type Props = {
  card: BirthdayCard;
  tier: QualityTier;
  song: ReturnType<typeof useSong>;
  onGiveUp: (reason: string) => void;
  onRestart: () => void;
  testing: boolean;
};

const defaultLetter = (age: number | null) =>
  `Happy birthday! ${age === null ? "Today" : `Turning ${age}`} is a wonderful thing to celebrate, and I'm so glad I get to say it out loud: you make life brighter just by being in it.\n\nHere's to a year that feels like yours from the very first day.`;

/** The gift: letter, photos, song, cake, wish. A page can't be shared without a letter and photos, so only previews ever miss one. */
export function Journey({ card, tier, song, onGiveUp, onRestart, testing }: Props) {
  const [id, setId] = useState("letter");
  const quality = tier === "2d" ? null : QUALITY[tier];

  const steps: Step[] = [
    { id: "letter", label: "The letter", icon: "letter", tint: "#f9bfcc", tint2: "#e7cdf0", show: () => <Letter name={card.name} from={card.from} message={card.message ?? defaultLetter(card.age)} /> },
    ...(card.photos.length > 0 ? [{ id: "moments", label: "Moments", icon: "camera" as const, tint: "#fcbdaa", tint2: "#f6c3d2", show: () => <PhotoBooth photos={card.photos} /> }] : []),
    { id: "song", label: isBirthdayMusic(card.track) ? "Your music" : "Our song", icon: "song", tint: "#c4e6d4", tint2: "#d5dcec", show: () => <SongDeck track={card.track} song={song} /> },
    {
      id: "candles", label: "The candles", icon: "candle", tint: "#fbe0cf", tint2: "#fbe0cf",
      show: () => <Candles quality={quality} onGiveUp={onGiveUp} onListen={song.pause} onOut={song.play} onDone={() => go(at + 1)} testing={testing} />,
    },
    { id: "wish", label: "The wish", icon: "heart", tint: "#fdeedd", tint2: "#fde3b4", show: () => null },
  ];
  const at = steps.findIndex((s) => s.id === id);
  const step = steps[at]!;
  const isLast = at === steps.length - 1;

  /** Steps only ever move forward one at a time, but the last one can go back to any. */
  function go(to: number) {
    const target = steps[to];
    if (!target) return;
    // History counts the front as 0, so every step is one more than its place here.
    if (to > at) stepForward(to + 1);
    else stepBack(to + 1);
    setId(target.id);
  }

  const latest = useRef({ go, at, steps, onRestart });
  useEffect(() => { latest.current = { go, at, steps, onRestart }; });
  useEffect(() => onStepChange((step) => {
    const { steps, onRestart } = latest.current;
    if (step === 0) onRestart();
    else setId((now) => steps[step - 1]?.id ?? now);
  }), []);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      // The photo viewer uses the same keys.
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") latest.current.go(latest.current.at + 1);
      if (e.key === "ArrowLeft") latest.current.go(latest.current.at - 1);
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, []);

  return (
    <main className={styles.journey} style={{ "--tint": step.tint, "--tint2": step.tint2 } as CSSProperties}>
      <div key={`tint-${step.id}`} className={styles.tint} />
      <Party />
      <div className={styles.stage}>
        <div key={step.id}>
          {step.id === "wish"
            ? <FinalWish name={card.name} from={card.from} age={card.age} quality={quality} onGiveUp={onGiveUp} steps={steps.slice(0, -1)} onGo={go} onAgain={onRestart} />
            : step.show()}
        </div>
      </div>
      <div className={styles.mark} aria-hidden><LogoMark size={40} />{card.age !== null && <b>{card.age}</b>}</div>
      {song.playing && step.id !== "song" && <button className={styles.sound} onClick={song.pause} aria-label="Pause the song"><Icon d={ICONS.pause} /></button>}
      <nav className={styles.nav} aria-label="Your gift">
        <button onClick={() => (at > 0 ? go(at - 1) : onRestart())} aria-label="Back"><Icon d={ICONS.left} /></button>
        <div aria-live="polite">
          <b>{step.label}</b>
          <span aria-hidden>{steps.map((s, i) => <i key={s.id} data-at={i < at ? "past" : i === at ? "now" : "ahead"} />)}</span>
        </div>
        <small>{at + 1}/{steps.length}</small>
        <button onClick={() => go(at + 1)} disabled={isLast} aria-label={isLast ? "That was the last step" : "Next"}><Icon d={ICONS.right} /></button>
      </nav>
      {step.id === "letter" && <Confetti />}
    </main>
  );
}
