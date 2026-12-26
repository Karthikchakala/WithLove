import type { CSSProperties } from "react";
import styles from "./party.module.css";

/** Left (%), width (rem), seconds to cross, how far along it starts, colour, and how faint it is. */
const BALLOONS = [
  [3, 3.6, 25, 0.5, "#f08cab", 0.85], [15, 2.2, 34, 0.1, "#f6c667", 0.6], [84, 3.9, 28, 0.25, "#b797ee", 0.85],
  [73, 2.3, 37, 0.75, "#8fd9ba", 0.55], [94, 2.5, 32, 0.9, "#f79a94", 0.7], [38, 1.6, 44, 0.65, "#8ec5f2", 0.4],
] as const;
const PAPER_COLOURS = ["#f4a6b7", "#f8dc92", "#a9e6c6", "#c9b3f2", "#f79a94", "#8ec5f2"];
const PAPERS = Array.from({ length: 16 }, (_, i) => ({
  // Steps of 38% spread them out without looking like a grid.
  left: (i * 38 + 4) % 100, wide: i % 3 === 0 ? 0.75 : 0.5, tall: i % 4 === 1 ? 0.5 : 0.95, seconds: 13 + ((i * 5) % 9), start: (i * 0.37) % 1,
  flutter: 2.6 + (i % 5) * 0.5, colour: PAPER_COLOURS[i % PAPER_COLOURS.length]!,
}));
/** Curled ribbons. Left (%), seconds, how far along, colour. */
const RIBBONS = [[9, 21, 0.3, "#f08cab"], [90, 24, 0.7, "#f0b94e"], [60, 27, 0.05, "#b797ee"]] as const;
/** Left (%), width (rem), seconds, how far along. */
const HEARTS = [[23, 1, 19, 0.4], [80, 1.3, 22, 0.05], [50, 0.8, 26, 0.7], [7, 0.9, 23, 0.85]] as const;

const moving = (left: number, seconds: number, start: number, more: Record<string, string | number> = {}) =>
  ({ left: `${left}%`, animationDuration: `${seconds}s`, animationDelay: `${-start * seconds}s`, "--at": start, ...more }) as CSSProperties;
const middle = (left: number) => left > 12 && left < 82;

/**
 * Balloons, falling paper, ribbons, hearts and a paper plane, behind an opened wish. Decoration only.
 * `pinned` keeps it on screen behind a page that scrolls; that page needs `isolation: isolate`.
 */
export function Party({ pinned = false }: { pinned?: boolean }) {
  return (
    <div className={styles.party} data-pinned={pinned} aria-hidden>
      {HEARTS.map(([left, width, seconds, start]) => (
        <span key={left} className={styles.rise} data-middle={middle(left)} style={moving(left, seconds, start, { width: `${width}rem`, "--faint": 0.55 })}>
          <svg viewBox="0 0 24 24" className={styles.sway} style={{ animationDuration: "4s" }}><path d="M12 21C5 16 2 12.500 2 8.500a5 5 0 0 1 10-1.500 5 5 0 0 1 10 1.500c0 4-3 7.500-10 12.500z" fill="#f0719a" /></svg>
        </span>
      ))}
      {BALLOONS.map(([left, width, seconds, start, colour, faint]) => (
        <span key={left} className={styles.rise} data-middle={middle(left)} style={moving(left, seconds, start, { width: `${width}rem`, "--faint": faint })}>
          <svg viewBox="0 0 60 150" className={styles.sway} style={{ animationDuration: `${seconds / 5}s` }}>
            <path d="M30 76q-7 18 0 36t-2 38" fill="none" stroke="#a58aa5" strokeWidth="1.200" opacity=".6" />
            <path d="M30 2C13 2 3 15 3 32c0 19 15 34 27 39 12-5 27-20 27-39C57 15 47 2 30 2zM30 70l-5 7h10z" fill={colour} />
            <path d="M30 2C47 2 57 15 57 32c0 19-15 34-27 39 9-10 15-24 15-39 0-14-5-25-15-30z" fill="#5b1846" opacity=".13" />
            <ellipse cx="18" cy="20" rx="5" ry="9" transform="rotate(28 18 20)" fill="#fff" opacity=".6" />
          </svg>
        </span>
      ))}
      {PAPERS.map((p, i) => (
        <span key={i} className={styles.fall} data-middle={middle(p.left)} style={moving(p.left, p.seconds, p.start, { "--faint": 0.85 })}>
          <i className={styles.paper} style={{ width: `${p.wide}rem`, height: `${p.tall}rem`, background: p.colour, animationDuration: `${p.flutter}s` }} />
        </span>
      ))}
      {RIBBONS.map(([left, seconds, start, colour]) => (
        <span key={left} className={styles.fall} data-middle={middle(left)} style={moving(left, seconds, start, { width: "0.9rem", "--faint": 0.7 })}>
          <svg viewBox="0 0 16 64" className={styles.sway} style={{ animationDuration: "3.4s" }}><path d="M8 2c9 5-9 11 0 17s-9 11 0 17-9 11 0 17 2 6 0 9" fill="none" stroke={colour} strokeWidth="3" strokeLinecap="round" /></svg>
        </span>
      ))}
      <span className={styles.plane}>
        <svg viewBox="0 0 120 40">
          <path d="M2 30q22-22 40-8t36 2" fill="none" stroke="#c79bb4" strokeWidth="1.500" strokeDasharray="1 6" strokeLinecap="round" />
          <path d="M82 22l36-16-14 30-9-10z" fill="#fff" /><path d="M95 26l23-20-14 30z" fill="#ecd5e2" /><path d="M95 26l1 10 4-5z" fill="#c79bb4" />
        </svg>
      </span>
    </div>
  );
}
