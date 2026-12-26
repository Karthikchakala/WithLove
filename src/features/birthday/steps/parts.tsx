import type { ReactNode } from "react";
import styles from "./steps.module.css";

/** Small label above a step's title. */
export function Heading({ over, children, side = "center" }: { over: string; children: ReactNode; side?: "center" | "left" }) {
  return (
    <header className={styles.heading} data-side={side}>
      <p>{over}</p>
      <h2>{children}</h2>
    </header>
  );
}

export const HEART = "M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z";
export const STAR = "M12 2.500l2.700 6 6.500.700-4.900 4.300 1.400 6.400L12 16.600l-5.700 3.300 1.400-6.400-4.900-4.300 6.500-.700z";

export const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

export const ICONS = {
  left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", up: "M5 15l7-7 7 7", down: "M5 9l7 7 7-7", close: "M6 6l12 12M18 6L6 18",
  gift: "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C9 8 7 7 7 5s4-3 5 3c1-6 5-5 5-3s-2 3-5 3z",
  game: "M7 8h10a4 4 0 0 1 4 4v2a4 4 0 0 1-7 2.500h-4A4 4 0 0 1 3 14v-2a4 4 0 0 1 4-4zM8 11v3M6.500 12.500h3M15.500 12.500h.01M18 12.500h.01",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21",
  wind: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7",
  again: "M4 5v5h5M4.500 10a8 8 0 1 1-.500 4",
  letter: "M3 6h18v13H3zM3 7l9 7 9-7", book: "M4 5h7v15H4zM13 5h7v15h-7z", camera: "M3 8h4l2-3h6l2 3h4v12H3zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  pin: "M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 7.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", calendar: "M4 5h16v16H4zM4 10h16M8 2v5M16 2v5",
  song: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", candle: "M9 10h6v11H9zM12 10V8M12 7c2-1.500 1.500-3 0-5-1.500 2-2 3.500 0 5z",
  pause: "M8 5v14M16 5v14", star: STAR, heart: HEART,
} as const;
export type IconName = keyof typeof ICONS;

const COLOURS = ["#c2185b", "#f79a94", "#c9b3f2", "#8fdcbc", "#f8dc92", "#fff6f0"];
/** A burst that falls once. The numbers only need to look random. */
export function Confetti({ count = 54 }: { count?: number }) {
  return (
    <div className={styles.confetti} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 100}%`, width: 5 + (i % 3) * 3, height: i % 4 === 0 ? 8 : 5 + (i % 5) * 3, borderRadius: i % 7 === 0 ? "50%" : 2,
          background: COLOURS[i % COLOURS.length], animationDuration: `${2.4 + (i % 7) * 0.45}s`, animationDelay: `${(i % 9) * 0.07}s`, rotate: `${(i * 71) % 360}deg`,
        }} />
      ))}
    </div>
  );
}
