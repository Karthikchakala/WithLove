"use client";

import { useEffect, useRef, useState } from "react";
import { HEART, Icon, ICONS } from "./parts";
import styles from "./letter.module.css";

/** An envelope that opens by itself. Pull the letter up, or tap the arrow, to read it full size. */
export function Letter({ name, from, message }: { name: string; from: string | null; message: string }) {
  const [state, setState] = useState<"sealed" | "peek" | "full">("sealed");
  const pulledFrom = useRef<number | null>(null);
  const pulled = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => setState("peek"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
    return () => clearTimeout(timer);
  }, []);
  const full = state === "full";

  return (
    <div className={styles.scene} data-state={state}
      onPointerDown={(e) => { pulledFrom.current = e.clientY; pulled.current = false; }}
      onPointerMove={(e) => {
        if (pulledFrom.current === null || full || pulledFrom.current - e.clientY < 36) return;
        pulledFrom.current = null;
        pulled.current = true;
        setState("full");
      }}
      onPointerUp={() => { pulledFrom.current = null; }}
      onPointerCancel={() => { pulledFrom.current = null; }}
    >
      <p className={styles.intro} aria-hidden><b>The letter</b>Revealing your gift…</p>
      <article className={styles.sheet} aria-label="A letter for you" inert={state === "sealed"}>
        <header>
          <div><p>Open the envelope</p><h2>A letter for you</h2></div>
          <button onClick={() => setState(full ? "peek" : "full")} aria-label={full ? "Make the letter smaller" : "Read the whole letter"}><Icon d={full ? ICONS.down : ICONS.up} /></button>
          <button onClick={() => setState(full ? "peek" : "sealed")} aria-label={full ? "Put the letter down" : "Put the letter back"}><Icon d={ICONS.close} /></button>
        </header>
        <div className={styles.words} tabIndex={full ? 0 : -1}>
          <p className={styles.dear}>Dear {name},</p>
          <p>{message}</p>
          {from && <p className={styles.sign}>{from}</p>}
        </div>
      </article>
      <div className={styles.envelope}>
        <span className={styles.back} />
        <span className={styles.flap}><i /><i /></span>
        <span className={styles.pocket}><i /><i /><i /></span>
      </div>
      <button className={styles.seal} tabIndex={full ? -1 : 0} onClick={() => !pulled.current && setState(state === "sealed" ? "peek" : "full")} aria-label={state === "sealed" ? "Open the envelope" : "Read the whole letter"}>
        <svg viewBox="0 0 24 24" aria-hidden><path d={HEART} /></svg>
      </button>
      <p className={styles.pull} aria-hidden><Icon d={ICONS.up} size={12} /> {state === "sealed" ? "Tap the seal" : "Pull up to read"}</p>
    </div>
  );
}
