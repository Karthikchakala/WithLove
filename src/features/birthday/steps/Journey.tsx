"use client";

import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "@/components/Brand";
import type { useSong } from "@/features/gift/useSong";
import { QUALITY, type QualityTier } from "@/features/stage/quality";
import { TEMPLATES } from "@/templates/registry";
import type { BirthdayCard } from "../card";
import { Candles } from "./Candles";
import { ClawMachine } from "./ClawMachine";
import { FinalWish } from "./FinalWish";
import { KeepDate } from "./KeepDate";
import { Letter } from "./Letter";
import { Confetti, Icon, ICONS, type IconName } from "./parts";
import { PhotoBooth } from "./PhotoBooth";
import { Places } from "./Places";
import { SongDeck } from "./SongDeck";
import { StoryBook } from "./StoryBook";
import { Surprise } from "./Surprise";
import { WishJar } from "./WishJar";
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

/** The gift, one step at a time. Steps with nothing in them are left out; the candles always come last. */
export function Journey({ card, tier, song, onGiveUp, onRestart, testing }: Props) {
  const [id, setId] = useState("letter");
  const quality = tier === "2d" ? null : QUALITY[tier];
  const template = TEMPLATES.find((t) => t.id === card.templateId && t.load);
  const go = useCallback((next: string) => setId(next), []);

  const steps: Step[] = [
    { id: "letter", label: "The letter", icon: "letter", tint: "#f9bfcc", tint2: "#e7cdf0", show: () => <Letter name={card.name} from={card.from} message={card.message ?? defaultLetter(card.age)} /> },
    { id: "loves", label: "What I love", icon: "game", tint: "#d9c4f2", tint2: "#e7cdf0", show: () => <ClawMachine reasons={card.loves} from={card.from} /> },
    ...(card.story.length > 0 ? [{ id: "story", label: "Our story", icon: "book" as const, tint: "#c4e6d4", tint2: "#d5dcec", show: () => <StoryBook chapters={card.story} /> }] : []),
    { id: "wishes", label: "Wishes", icon: "star", tint: "#fddfa4", tint2: "#e7cdd8", show: () => <WishJar wishes={card.wishes} /> },
    ...(card.photos.length > 0 ? [{ id: "moments", label: "Moments", icon: "camera" as const, tint: "#fcbdaa", tint2: "#f6c3d2", show: () => <PhotoBooth photos={card.photos} /> }] : []),
    ...(card.places.length > 0 ? [{ id: "places", label: "Places", icon: "pin" as const, tint: "#f7c3d3", tint2: "#e7cdf0", show: () => <Places places={card.places} /> }] : []),
    { id: "date", label: "Our date", icon: "calendar", tint: "#d9c4f2", tint2: "#e7cdf0", show: () => <KeepDate keep={card.keep} /> },
    ...(card.track ? [{ id: "song", label: "Our song", icon: "song" as const, tint: "#c4e6d4", tint2: "#d5dcec", show: () => <SongDeck track={card.track!} song={song} /> }] : []),
    // Without 3D there is nothing to see here, and their photos have their own step.
    ...(template && quality ? [{ id: "surprise", label: "A surprise", icon: "gift" as const, tint: "transparent", tint2: "transparent", show: () => <Surprise template={template} name={card.name} photos={card.photos} quality={quality} onGiveUp={onGiveUp} /> }] : []),
    {
      id: "candles", label: "The candles", icon: "candle", tint: "#fbe0cf", tint2: "#fbe0cf",
      show: () => <Candles quality={quality} onGiveUp={onGiveUp} onListen={song.pause} onOut={() => card.track && song.play()} onDone={() => setId((now) => (now === "candles" ? "wish" : now))} testing={testing} />,
    },
    { id: "wish", label: "The wish", icon: "heart", tint: "#fdeedd", tint2: "#fde3b4", show: () => null },
  ];
  // A phone that gives up on 3D halfway loses the surprise step, so carry on from the candles.
  const found = steps.findIndex((s) => s.id === id);
  const at = found >= 0 ? found : steps.length - 2;
  const step = steps[at]!;
  const previous = steps[at - 1]?.id;
  const next = steps[at + 1]?.id;

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      // The photo viewer uses the same keys.
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && previous) go(previous);
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [next, previous, go]);

  return (
    <main className={styles.journey} style={{ "--tint": step.tint, "--tint2": step.tint2 } as CSSProperties}>
      <div key={`tint-${step.id}`} className={styles.tint} />
      <div className={styles.stage}>
        <div key={step.id}>
          {step.id === "wish"
            ? <FinalWish name={card.name} from={card.from} age={card.age} quality={quality} onGiveUp={onGiveUp} steps={steps.slice(0, -1)} onGo={(i) => go(steps[i]!.id)} onAgain={onRestart} />
            : step.show()}
        </div>
      </div>
      <div className={styles.mark} aria-hidden><LogoMark size={40} />{card.age !== null && <b>{card.age}</b>}</div>
      {song.playing && step.id !== "song" && <button className={styles.sound} onClick={song.pause} aria-label="Pause the song"><Icon d={ICONS.pause} /></button>}
      <nav className={styles.nav} aria-label="Your gift">
        <button onClick={() => (previous ? go(previous) : onRestart())} aria-label="Back"><Icon d={ICONS.left} /></button>
        <div aria-live="polite">
          <b>{step.label}</b>
          <span aria-hidden>{steps.map((s, i) => <i key={s.id} data-at={i < at ? "past" : i === at ? "now" : "ahead"} />)}</span>
        </div>
        <small>{at + 1}/{steps.length}</small>
        <button onClick={() => next && go(next)} disabled={!next} aria-label={next ? "Next" : "That was the last step"}><Icon d={ICONS.right} /></button>
      </nav>
      {step.id === "letter" && <Confetti />}
    </main>
  );
}
