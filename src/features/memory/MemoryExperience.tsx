"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Gift } from "@/features/gift/content";
import { Closing } from "@/features/gift/Closing";
import { Arrow, Gallery } from "@/features/gift/Gallery";
import { SongPlayer } from "@/features/gift/SongPlayer";
import { useSong } from "@/features/gift/useSong";
import styles from "./memory.module.css";

export type MemoryCard = Gift & { title: string; happenedOn: string | null };

/** How many prints show at once. The rest wait underneath. */
const VISIBLE = 4;
const TILT = [-2, 3.5, -4.5, 2, -3, 5, -1.5];
/** A shorter drag than this is a change of mind. */
const SWIPE_PX = 50;

const longDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A pile of printed photos, face down with the title on the back. Turn it over, then look through them one by one. */
export function MemoryExperience({ card, onBegin }: { card: MemoryCard; onBegin?: () => Promise<void> }) {
  const [turned, setTurned] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const song = useSong(card.track);
  const date = card.happenedOn && longDate(card.happenedOn);
  const several = card.photos.length > 1;
  const pile = usePile(card.photos.length);

  const turnOver = () => {
    if (turned) return;
    setTurned(true);
    song.play();
    // Their photos matter more than our tracking, so a failure here is ignored.
    void onBegin?.().catch(() => {});
  };

  // The button they pressed is gone, so screen readers and keyboards continue from the title.
  useEffect(() => {
    if (turned) heading.current?.focus({ preventScroll: true });
  }, [turned]);

  const widest = Math.max(...card.photos.map((p) => p.width / p.height));
  return (
    <main className={styles.page}>
      <section className={styles.table}>
        <header>
          <h1 ref={heading} tabIndex={-1}>
            {turned ? card.title : `A memory for ${card.name}`}
          </h1>
          {turned && date && <p>{date}</p>}
        </header>

        <div
          className={styles.pile}
          data-turned={turned}
          style={{ "--widest": widest } as CSSProperties}
          {...(turned ? several && pile.handlers : { onClick: turnOver })}
        >
          {card.photos.map((photo, i) => {
            const depth = pile.depthOf(i);
            const moved = pile.moved?.index === i ? pile.moved : null;
            if (depth >= VISIBLE && !moved) return null;
            const place = {
              "--ratio": photo.width / photo.height,
              "--tilt": `${TILT[i % TILT.length]}deg`,
              "--rest": depth < VISIBLE ? 1 : 0,
              "--delay": `${depth * 70}ms`,
              "--side": moved?.side,
              "--from": moved && `${moved.from}px`,
              zIndex: VISIBLE - depth,
            } as CSSProperties;
            return (
              <div key={photo.src} ref={depth === 0 ? pile.top : undefined} className={styles.print} data-moved={moved?.way} style={place} aria-hidden={depth > 0 || !turned}>
                <div className={styles.turn}>
                  <div className={styles.face}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.src} alt={`Photo ${i + 1} of ${card.photos.length}`} width={photo.width} height={photo.height} draggable={false} decoding="async" />
                  </div>
                  <div className={styles.back}>
                    {depth === 0 && !turned && (
                      <p>
                        {card.title}
                        {date && <span>{date}</span>}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.controls}>
          {!turned ? (
            <button className={styles.main} onClick={turnOver}>
              Turn it over
            </button>
          ) : (
            <>
              {several && (
                <div className={styles.steps}>
                  <button onClick={pile.back} aria-label="Previous photo">
                    <Arrow d="M15 5l-7 7 7 7" />
                  </button>
                  <span aria-live="polite">
                    {pile.index + 1} of {card.photos.length}
                  </span>
                  <button onClick={() => pile.next()} aria-label="Next photo">
                    <Arrow d="M9 5l7 7-7 7" />
                  </button>
                </div>
              )}
              {card.track && <SongPlayer track={card.track} song={song} />}
              {card.message && (
                <a className={styles.main} href="#message">
                  Read the message
                </a>
              )}
            </>
          )}
        </div>
      </section>

      {turned && card.message && (
        <section id="message" className={styles.message}>
          <p>{card.message}</p>
          {card.from && <p className={styles.signature}>{card.from}</p>}
        </section>
      )}
      {turned && several && <Gallery id="photos" title="All the photos" photos={card.photos} />}
      {turned && <Closing name={card.name} from={card.from} />}
    </main>
  );
}

type Moved = { index: number; way: "under" | "over"; side: 1 | -1; from: number };

/** Which print is on top. Swiping or tapping it slides it out and under the pile, as you would by hand. */
function usePile(count: number) {
  const [{ index, moved }, setPile] = useState<{ index: number; moved: Moved | null }>({ index: 0, moved: null });
  const top = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; by: number } | null>(null);
  const swiped = useRef(false);

  const next = (side: 1 | -1 = 1, from = 0) =>
    setPile((p) => ({ index: (p.index + 1) % count, moved: { index: p.index, way: "under", side, from } }));
  const back = () =>
    setPile((p) => {
      const previous = (p.index - 1 + count) % count;
      return { index: previous, moved: { index: previous, way: "over", side: -1, from: 0 } };
    });

  const release = (e: PointerEvent) => {
    const { current } = drag;
    if (current?.id !== e.pointerId) return;
    drag.current = null;
    top.current?.style.removeProperty("--drag");
    if (e.type === "pointerup" && Math.abs(current.by) >= SWIPE_PX) next(current.by > 0 ? 1 : -1, current.by);
  };
  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      swiped.current = false;
      if (!e.isPrimary || e.button !== 0) return;
      drag.current = { id: e.pointerId, x: e.clientX, by: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const { current } = drag;
      if (current?.id !== e.pointerId) return;
      current.by = e.clientX - current.x;
      if (Math.abs(current.by) > 8) swiped.current = true;
      top.current?.style.setProperty("--drag", `${current.by}px`);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClick: () => {
      // A drag also ends in a click.
      if (!swiped.current) next();
    },
  };
  return { index, moved, top, next, back, handlers, depthOf: (i: number) => (i - index + count) % count };
}
