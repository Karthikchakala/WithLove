"use client";

import { useEffect, useState } from "react";
import { Heading, Icon, ICONS } from "./parts";
import styles from "./story.module.css";

/** A cover that opens onto their chapters, one page each. */
export function StoryBook({ chapters }: { chapters: string[] }) {
  const [page, setPage] = useState(-1);
  const [back, setBack] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPage((at) => Math.max(at, 0)), 1500);
    return () => clearTimeout(timer);
  }, []);
  const turn = (by: number) => { setBack(by < 0); setPage((at) => at + by); };
  const chapter = chapters[Math.max(page, 0)]!;

  return (
    <div className={styles.step}>
      <Heading over="Chapter by chapter">Our story</Heading>
      <div className={styles.book}>
        <article key={page} className={styles.page} data-back={back} data-long={chapter.length > 260} tabIndex={0} aria-label={`Chapter ${Math.max(page, 0) + 1}`}>
          <h3>Chapter {Math.max(page, 0) + 1}</h3>
          <p>{chapter}</p>
          <span aria-hidden>{Math.max(page, 0) + 1}</span>
        </article>
        <button className={styles.cover} data-open={page >= 0} onClick={() => setPage(0)} tabIndex={page >= 0 ? -1 : 0} aria-label="Open the book" aria-hidden={page >= 0}>
          <Presents />
          <span><em>Once upon a time…</em><b>Our story</b><i aria-hidden>• • • • • • • •</i></span>
        </button>
      </div>
      <nav className={styles.pages} aria-label="Chapters" style={{ visibility: page >= 0 && chapters.length > 1 ? "visible" : "hidden" }}>
        <button onClick={() => turn(-1)} disabled={page <= 0} aria-label="Previous chapter"><Icon d={ICONS.left} /></button>
        <span aria-live="polite">Page {Math.max(page, 0) + 1} of {chapters.length}</span>
        <button onClick={() => turn(1)} disabled={page >= chapters.length - 1} aria-label="Next chapter"><Icon d={ICONS.right} /></button>
      </nav>
    </div>
  );
}

const BOXES = [[34, 104, 72, 46, "#b99af0", "#7fd0ab"], [43, 62, 54, 44, "#f9a3bd", "#fbd68a"], [51, 28, 38, 36, "#fbd68a", "#d42a4e"]] as const;
const Presents = () => (
  <svg viewBox="0 0 140 156" aria-hidden>
    <g stroke="#fff" strokeWidth="9" strokeLinejoin="round">{BOXES.map(([x, y, w, h]) => <rect key={y} x={x} y={y} width={w} height={h} rx="4" />)}<ellipse cx="70" cy="24" rx="19" ry="7" fill="#fff" /></g>
    {BOXES.map(([x, y, w, h, paper, ribbon]) => (
      <g key={y}>
        <rect x={x} y={y} width={w} height={h} rx="4" fill={paper} /><rect x={x + w * 0.62} y={y} width={w * 0.38} height={h} rx="4" fill="#5b2160" opacity=".12" />
        <rect x={x - 3} y={y} width={w + 6} height="10" rx="3" fill={paper} /><rect x={x - 3} y={y + 8} width={w + 6} height="3" fill="#5b2160" opacity=".14" />
        <rect x="64" y={y} width="12" height={h} fill={ribbon} />
        <path d={`M70 ${y}q-20-16-20-4 2 8 20 4 18 4 20-4 0-12-20 4z`} fill={ribbon} stroke="#5b2160" strokeOpacity=".18" />
      </g>
    ))}
  </svg>
);
