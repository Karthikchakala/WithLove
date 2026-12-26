"use client";

import { useEffect, useRef, useState } from "react";
import { Backdrop } from "@/components/Backdrop";
import { Party } from "@/components/Party";
import type { Gift } from "@/features/gift/content";
import { Closing } from "@/features/gift/Closing";
import { Gallery } from "@/features/gift/Gallery";
import { SongPlayer } from "@/features/gift/SongPlayer";
import { useSong } from "@/features/gift/useSong";
import styles from "./letter.module.css";

export type LetterCard = Gift & { title: string };

/** Matches the length of the opening animation in the stylesheet. */
const OPENING_MS = 2100;

export function LetterExperience({ card, onBegin }: { card: LetterCard; onBegin?: () => Promise<void> }) {
  const [phase, setPhase] = useState<"sealed" | "opening" | "reading">("sealed");
  const letter = useRef<HTMLElement>(null);
  const song = useSong(card.track);

  const open = () => {
    if (phase !== "sealed") return;
    setPhase(matchMedia("(prefers-reduced-motion: reduce)").matches ? "reading" : "opening");
    song.play();
    // Their letter matters more than our tracking, so a failure here is ignored.
    void onBegin?.().catch(() => {});
  };

  useEffect(() => {
    if (phase === "opening") {
      const timer = setTimeout(() => setPhase("reading"), OPENING_MS);
      return () => clearTimeout(timer);
    }
    // The envelope button is gone, so screen readers and keyboards continue from the letter.
    if (phase === "reading") letter.current?.focus({ preventScroll: true });
  }, [phase]);

  if (phase !== "reading") {
    return (
      <main className={styles.table} data-opening={phase === "opening"}>
        <Backdrop balloons={0} />
        <h1>
          A letter for <span>{card.name}</span>
        </h1>
        <button className={styles.envelope} onClick={open} aria-label="Open your letter">
          <span className={styles.back} />
          <span className={styles.sheet} />
          <span className={styles.front} />
          <span className={styles.flap}>
            <span className={styles.outside} />
            <span className={styles.lining} />
          </span>
          <span className={styles.seal}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z" />
            </svg>
          </span>
        </button>
        <p>Tap the seal to open it</p>
      </main>
    );
  }

  return (
    <main className={styles.desk}>
      <Party pinned />
      {card.track && (
        <div className={styles.music}>
          <SongPlayer track={card.track} song={song} />
        </div>
      )}
      <article ref={letter} tabIndex={-1} className={styles.letter} aria-labelledby="letter-title">
        <h1 id="letter-title">{card.title}</h1>
        <p className={styles.words}>{card.message}</p>
        {card.from && <p className={styles.signature}>{card.from}</p>}
      </article>
      {card.photos.length > 0 && <Gallery id="photos" photos={card.photos} />}
      <Closing name={card.name} from={card.from} />
    </main>
  );
}
