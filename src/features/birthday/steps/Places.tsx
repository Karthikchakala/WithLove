"use client";

import { useState } from "react";
import type { BirthdayCard } from "../card";
import { HEART } from "./parts";
import styles from "./cards.module.css";

/** A point along the route drawn on the map, from 0 (start) to 1 (end). */
const along = (t: number) => [46 + t * 228, 118 - Math.sin(t * Math.PI * 2.1) * 34 - t * 22] as const;
const ROUTE = `M${Array.from({ length: 41 }, (_, i) => along(i / 40).map((v) => v.toFixed(1)).join(" ")).join("L")}`;

/** A folded map. Choosing a place moves the pin there. */
export function Places({ places }: { places: BirthdayCard["places"] }) {
  const [chosen, setChosen] = useState(0);
  const spot = (i: number) => along(places.length === 1 ? 0.72 : i / (places.length - 1));
  const [px, py] = spot(chosen);
  return (
    <div className={styles.step}>
      <svg className={styles.map} viewBox="0 -14 320 224" aria-hidden>
        <defs>
          <linearGradient id="mp-pin" x2="1" y2="1"><stop stopColor="#ff6f7f" /><stop offset="1" stopColor="#b90f35" /></linearGradient>
          <clipPath id="mp-paper"><path d="M14 34l72-20 74 22 74-22 72 20v144l-72-18-74 22-74-22-72 18z" /></clipPath>
        </defs>
        <path d="M14 34l72-20 74 22 74-22 72 20v144l-72-18-74 22-74-22-72 18z" transform="translate(3 9)" fill="#5b3560" opacity=".18" />
        <g clipPath="url(#mp-paper)">
          <path d="M0 0h320v210H0z" fill="#c5ecd2" />
          <path d="M-10 160q60-50 100-20t90 6 160 30v60H-10zM210-10q10 60 60 56t70-10V-10z" fill="#c9b8f4" />
          <path d="M20 60q30-20 50 4t-10 34-50-10zM170 60q40-14 46 14t-34 26-12-40zM236 118q30-6 40 14t-28 20z" fill="#9edcb6" />
          <path d="M-10 90Q60 60 120 110T330 70M90-10q10 70-14 110t10 120M230-10q-20 80 10 120t0 110" fill="none" stroke="#fff8e6" strokeWidth="11" /><path d="M-10 90Q60 60 120 110T330 70M90-10q10 70-14 110t10 120M230-10q-20 80 10 120t0 110" fill="none" stroke="#fbdc92" strokeWidth="6" />
          <path d="M86 0h74v210H86zM234 0h90v210h-90z" fill="#4b2d5c" opacity=".09" />
          <path d={ROUTE} fill="none" stroke="#d6244f" strokeWidth="4.500" strokeDasharray=".1 10" strokeLinecap="round" />
          {places.map((_, i) => { const [x, y] = spot(i); return <circle key={i} cx={x} cy={y} r="5" fill="#fff" stroke="#d6244f" strokeWidth="3" />; })}
        </g>
        <path d="M14 34l72-20 74 22 74-22 72 20v144l-72-18-74 22-74-22-72 18z" fill="none" stroke="#fffaf2" strokeWidth="5" strokeLinejoin="round" />
        <g className={styles.pin} style={{ transform: `translate(${px}px, ${py}px)` }}>
          <ellipse rx="11" ry="4" fill="#4b2d5c" opacity=".3" /><path d="M0 0C-6-14-24-24-24-42a24 24 0 0 1 48 0C24-24 6-14 0 0z" fill="url(#mp-pin)" /><ellipse cx="-9" cy="-54" rx="6" ry="4" transform="rotate(-35 -9 -54)" fill="#fff" opacity=".6" /><path d={HEART} transform="translate(-12 -55)" fill="#fff0f2" />
        </g>
      </svg>
      <section className={styles.card}>
        <p className={styles.over}>Where we have been</p>
        <h2>Our places</h2>
        <ul className={styles.places}>
          {places.map((place, i) => (
            <li key={i}><button aria-pressed={i === chosen} onClick={() => setChosen(i)}><b>{place.name}</b>{place.note && <span>{place.note}</span>}</button></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
