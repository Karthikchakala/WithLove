import styles from "./Cake2D.module.css";

const CANDLES = ["#f7a1b8", "#fbd68a", "#c4a5f0", "#9fe0bd", "#f77f9c"];
const TREATS = ["#fff3f0", "#fbd68a", "#fff3f0", "#9fe0bd", "#fbd68a", "#fff3f0", "#9fe0bd"];

type Props = { lit: readonly boolean[]; onCandle: (index: number) => void; age: number | null };

/** Drawn in SVG for phones without usable 3D and for people who ask for less motion. */
export function Cake2D({ lit, onCandle, age }: Props) {
  const digits = age === null ? "" : String(age);
  const left = digits.length > 1 ? digits.slice(0, Math.floor(digits.length / 2)) : "";
  const right = digits.slice(left.length);
  return (
    <svg className={styles.cake} viewBox="0 0 400 340" aria-hidden>
      <ellipse cx="200" cy="326" rx="110" ry="10" fill="#e9cfc2" />
      <path d="M176 268h48q0 34 34 50 6 8-8 8H150q-14 0-8-8 34-16 34-50z" fill="#f3ecea" />
      <ellipse cx="200" cy="264" rx="138" ry="15" fill="#fffdfb" />
      <rect x="92" y="184" width="216" height="80" rx="12" fill="#cbaeea" />
      <rect x="118" y="112" width="164" height="76" rx="10" fill="#f692b0" />
      <path d="M118 122q0-16 16-16h132q16 0 16 16v10q-10 22-20 0-10 26-22 2-10 16-22 0-10 28-22 0-10 26-22 0-10 16-20 0-10 22-20 0-8 14-16-2z" fill="#ffdfe7" />
      {TREATS.map((colour, i) => (
        <circle key={i} cx={113 + i * 29} cy="184" r="12" fill={colour} />
      ))}
      <path d="M200 108c-22-14-16-28-7-28 4 0 7 4 7 6 0-2 3-6 7-6 9 0 15 14-7 28z" fill="#d3122f" />
      {lit.map((isLit, i) => {
        const x = 136 + i * 32;
        return (
          <g key={i} onPointerDown={() => onCandle(i)}>
            <rect x={x - 15} y="26" width="30" height="84" fill="transparent" />
            <rect x={x - 4} y="66" width="8" height="42" rx="2" fill={CANDLES[i % CANDLES.length]} />
            <path d={`M${x} 66v-7`} stroke="#4a3338" strokeWidth="1.5" />
            <path className={isLit ? styles.flame : styles.out} d={`M${x} 34q10 14 6 21-6 8-12 0-4-7 6-21z`} fill="#ffb347" />
          </g>
        );
      })}
      <text className={styles.age} x="52" y="120">{left}</text>
      <text className={styles.age} x="348" y="120">{right}</text>
    </svg>
  );
}
