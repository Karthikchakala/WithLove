"use client";

import { useEffect, useRef, useState } from "react";
import { GiftBox } from "./GiftBox";
import styles from "./notice.module.css";

const HOLD_MS = 1500;
const HEART = "M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z";
const COLOURS = ["#f08cab", "#f6c667", "#c2185b", "#b797ee", "#f79a94"];

/**
 * A toy for anyone: a tap makes hearts fly out. Holding it is the owner's quiet way in.
 * It's only out of sight, not a lock: Google sign-in and the owner check still guard the dashboard.
 */
export function PlayfulGift() {
  const [taps, setTaps] = useState(0);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const letGo = () => clearTimeout(timer.current);
  const hold = () => {
    letGo();
    timer.current = setTimeout(() => {
      setOpen(true);
      timer.current = setTimeout(() => location.assign("/admin"), 650);
    }, HOLD_MS);
  };
  useEffect(() => {
    // Coming back can show the browser's saved copy, with the box still open.
    const shown = (e: PageTransitionEvent) => e.persisted && setOpen(false);
    addEventListener("pageshow", shown);
    return () => { clearTimeout(timer.current); removeEventListener("pageshow", shown); };
  }, []);
  // Once the lid is up, letting go no longer matters.
  const release = open ? undefined : letGo;

  return (
    <button type="button" className={styles.toy} data-open={open} aria-label="A wrapped gift"
      onClick={() => !open && setTaps((n) => n + 1)}
      onPointerDown={(e) => e.button === 0 && !open && hold()} onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && !open && hold()} onKeyUp={release} onBlur={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span key={taps} className={styles.pop} data-play={taps > 0}>
        {taps > 0 && COLOURS.map((colour, i) => <svg key={colour} viewBox="0 0 24 24" fill={colour} aria-hidden style={{ rotate: `${(i - 2) * 24}deg`, animationDelay: `${i * 40}ms` }}><path d={HEART} /></svg>)}
        <GiftBox />
      </span>
    </button>
  );
}
