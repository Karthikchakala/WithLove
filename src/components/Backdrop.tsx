import type { CSSProperties } from "react";
import styles from "./backdrop.module.css";

/** Left edge (%), width (rem), seconds to cross, how far through the climb it starts, colour, and how faint it is. */
const BALLOONS = [
  [5, 4.4, 24, 0.55, "#f08cab", 0.95], [17, 2.8, 32, 0.15, "#f6c667", 0.7], [29, 2, 40, 0.8, "#b797ee", 0.45],
  [66, 2.1, 38, 0.35, "#8fd9ba", 0.45], [77, 3, 30, 0.9, "#f79a94", 0.7], [88, 4.7, 26, 0.3, "#b797ee", 0.95], [48, 1.6, 46, 0.6, "#f08cab", 0.3],
] as const;
/** Left (%), top (%), size (rem) and delay (s). Kept to the edges, away from the words. */
const SPARKLES = [
  [11, 18, 0.9, 0], [24, 9, 0.6, 1.3], [38, 15, 0.45, 2.6], [63, 8, 0.6, 0.7], [80, 16, 0.9, 1.9], [93, 34, 0.55, 3.1],
  [6, 47, 0.55, 2.2], [14, 76, 0.75, 0.9], [32, 90, 0.5, 3.4], [58, 93, 0.6, 1.6], [76, 82, 0.8, 2.8], [91, 70, 0.6, 0.4],
] as const;

/** Balloons drifting up through soft light. Decoration only, and still for anyone who asks for less motion. */
export function Backdrop({ balloons = BALLOONS.length }: { balloons?: number }) {
  return (
    <div className={styles.sky} aria-hidden>
      <i className={styles.light} /><i className={styles.light} />
      {SPARKLES.map(([left, top, size, delay]) => (
        <svg key={left} className={styles.sparkle} viewBox="0 0 24 24" style={{ left: `${left}%`, top: `${top}%`, width: `${size}rem`, animationDelay: `${delay}s` }}><path d="M12 0q1 11 12 12-11 1-12 12Q11 13 0 12 11 11 12 0z" /></svg>
      ))}
      {BALLOONS.slice(0, balloons).map(([left, width, seconds, start, colour, opacity]) => (
        <span key={left} className={styles.balloon} data-middle={left > 10 && left < 85} style={{ left: `${left}%`, width: `${width}rem`, animationDuration: `${seconds}s`, animationDelay: `${-start * seconds}s`, "--still": `${-start * 100}svh`, "--faint": opacity } as CSSProperties}>
          <svg viewBox="0 0 60 150" style={{ animationDuration: `${seconds / 5}s` }}>
            <path d="M30 76q-7 18 0 36t-2 38" fill="none" stroke="currentColor" strokeWidth="1.200" opacity=".45" />
            <path d="M30 2C13 2 3 15 3 32c0 19 15 34 27 39 12-5 27-20 27-39C57 15 47 2 30 2z" fill={colour} />
            <path d="M30 2C47 2 57 15 57 32c0 19-15 34-27 39 9-10 15-24 15-39 0-14-5-25-15-30z" fill="#5b1846" opacity=".13" />
            <path d="M30 70l-5 7h10z" fill={colour} />
            <ellipse cx="18" cy="20" rx="5" ry="9" transform="rotate(28 18 20)" fill="#fff" opacity=".6" />
          </svg>
        </span>
      ))}
    </div>
  );
}
