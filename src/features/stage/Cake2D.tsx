import styles from "./Cake2D.module.css";

const COLOURS = ["#ff8fa3", "#ffd166", "#8fd3ff", "#b8f2c9", "#d9b8ff"];

/** Drawn in SVG for phones without usable 3D and for people who ask for less motion. */
export function Cake2D({ lit, onCandle }: { lit: readonly boolean[]; onCandle: (index: number) => void }) {
  return (
    <svg className={styles.cake} viewBox="0 0 320 300" aria-hidden>
      <ellipse cx="160" cy="268" rx="140" ry="16" fill="#f7ead9" />
      <rect x="50" y="178" width="220" height="86" rx="12" fill="#e8788f" />
      <path d="M50 190q0-18 18-18h184q18 0 18 18v8q-14 16-28 0-14 20-28 0-14 14-28 0-14 20-26 0-14 14-28 0-14 20-28 0-14 14-26 0-14 16-28 0z" fill="#fff4e6" />
      <rect x="86" y="112" width="148" height="64" rx="10" fill="#f4a3b1" />
      <path d="M86 122q0-16 16-16h116q16 0 16 16v6q-12 14-24 0-13 18-25 0-12 12-25 0-12 18-25 0-12 12-25 0-12 14-24 0z" fill="#fff4e6" />
      {lit.map((isLit, i) => {
        const x = 108 + i * 26;
        return (
          <g key={i} onPointerDown={() => onCandle(i)}>
            <rect x={x - 13} y="24" width="26" height="86" fill="transparent" />
            <rect x={x - 4} y="66" width="8" height="42" rx="2" fill={COLOURS[i % COLOURS.length]} />
            <path d={`M${x} 66v-7`} stroke="#c9b3c4" strokeWidth="1.5" />
            <path
              className={isLit ? styles.flame : styles.out}
              d={`M${x} 34q10 14 6 21-6 8-12 0-4-7 6-21z`}
              fill="#ffb347"
            />
          </g>
        );
      })}
    </svg>
  );
}
