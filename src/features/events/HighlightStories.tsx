"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/dates";
import type { Highlight } from "./highlights";
import styles from "./highlights.module.css";

const LABEL: Record<Highlight["kind"], string> = { birthday: "Birthday", letter: "Letter", memory: "Memory", festival: "Festival", anniversary: "Anniversary", other: "Event" };

/** Photo cards for what happened lately. Tapping one plays them all as full-screen stories. */
export function Highlights({ items }: { items: Highlight[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className={styles.strip}>
        {items.map((h, i) => (
          <li key={h.id}>
            <button className={styles.card} onClick={() => setOpen(i)} aria-label={`${h.heading}, ${h.when}. Play story`}>
              {/* Private photos come from our own signed route, which the image optimiser can't reach. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className={styles.picture}><img src={h.pictures[0]} alt="" loading={i < 4 ? "eager" : "lazy"} /></span>
              <b>{h.heading}</b>
              <small>{LABEL[h.kind]} · {h.when}</small>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <Stories items={items} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Stories({ items, start, onClose }: { items: Highlight[]; start: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState({ item: start, picture: 0 });
  const [held, setHeld] = useState(false);
  const heldSince = useRef(0);
  const story = items[at.item]!;

  const next = useCallback(() => {
    if (at.picture + 1 < story.pictures.length) setAt({ ...at, picture: at.picture + 1 });
    else if (at.item + 1 < items.length) setAt({ item: at.item + 1, picture: 0 });
    else dialog.current?.close();
  }, [at, story, items]);
  const back = useCallback(() => {
    if (at.picture > 0) setAt({ ...at, picture: at.picture - 1 });
    else if (at.item > 0) setAt({ item: at.item - 1, picture: 0 });
  }, [at]);

  useEffect(() => {
    dialog.current?.showModal();
    // Otherwise the first button is focused and outlined.
    dialog.current?.focus();
    // The page behind stays where it was.
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, []);

  const upcoming = story.pictures[at.picture + 1] ?? items[at.item + 1]?.pictures[0];
  return (
    <dialog ref={dialog} tabIndex={-1} className={styles.stories} aria-label="Highlights" onClose={onClose}
      onKeyDown={(e) => { if (e.key === "ArrowRight") next(); if (e.key === "ArrowLeft") back(); }}>
      <div className={styles.frame} data-held={held}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.blur} src={story.pictures[at.picture]} alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={`${at.item} ${at.picture}`} className={styles.photo} src={story.pictures[at.picture]} alt={`${story.heading}, picture ${at.picture + 1} of ${story.pictures.length}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {upcoming && <img src={upcoming} alt="" hidden />}
        <div className={styles.bars} aria-hidden>
          {/* The bar that fills is also the timer, so holding pauses both. Without motion, nothing moves on by itself. */}
          {story.pictures.map((p, i) => (
            <i key={`${at.item} ${p}`} data-state={i < at.picture ? "done" : i === at.picture ? "now" : "ahead"}><b key={String(i === at.picture)} onAnimationEnd={next} /></i>
          ))}
        </div>
        <div className={styles.sides} onPointerDown={() => { heldSince.current = Date.now(); setHeld(true); }}
          // Letting go after a pause only carries on. Keyboard clicks have no pointer, so `detail` is 0.
          onClickCapture={(e) => { if (e.detail > 0 && Date.now() - heldSince.current > 350) e.stopPropagation(); }}
          onPointerUp={() => setHeld(false)} onPointerLeave={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onContextMenu={(e) => e.preventDefault()}>
          <button onClick={back} aria-label="Previous" /><button onClick={next} aria-label="Next" />
        </div>
        <div className={styles.words} aria-live="polite">
          <small>{LABEL[story.kind]} · {formatDate(story.date)}</small>
          <h2>{story.heading}</h2>
          <p>{story.kind === "birthday" ? story.when : `${story.people} · ${story.when}`}</p>
          <Link href={`/admin/cards/${story.id}`}>{story.kind === "memory" ? "Open memory" : "Open page"}</Link>
        </div>
        <button className={styles.close} onClick={() => dialog.current?.close()} aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
    </dialog>
  );
}
