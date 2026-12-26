import type { CSSProperties } from "react";
import { Heading, STAR } from "./parts";
import styles from "./wishes.module.css";

const COLOURS = ["#f78fb0", "#b99af0", "#7fd8b4", "#ffc65c"];
/** Spread like sunflower seeds, so they fill the round of the glass evenly. */
const STARS = Array.from({ length: 74 }, (_, i) => {
  const [reach, turn] = [Math.sqrt((i + 0.5) / 74), i * 2.39996];
  return { x: 100 + Math.cos(turn) * reach * 64, y: 160 + Math.sin(turn) * reach * 54, size: 0.8 + (i % 3) * 0.17, tilt: (i * 41) % 70, colour: ["#ffd977", "#ffe9a8", "#ffb9a0", "#ffc4d6", "#fff3c9"][i % 5]! };
}).sort((a, b) => a.y - b.y);

/** Stars fly out of the jar, and each one unfolds into a wish. */
export function WishJar({ wishes }: { wishes: string[] }) {
  return (
    <div className={styles.step}>
      <Heading over="Make a wish">Wishes for your new year</Heading>
      <Jar />
      <ul tabIndex={0} aria-label="Wishes">
        {wishes.map((wish, i) => (
          <li key={i} style={{ "--i": i, "--colour": COLOURS[i % COLOURS.length] } as CSSProperties}>
            <svg viewBox="0 0 24 24" aria-hidden><path d={STAR} /></svg>
            <p>{wish}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Jar = () => (
  <svg className={styles.jar} viewBox="0 0 200 236" aria-hidden>
    <defs>
      <radialGradient id="wj-glow"><stop stopColor="#fff3b0" stopOpacity=".95" /><stop offset="1" stopColor="#ffd36b" stopOpacity="0" /></radialGradient>
      <linearGradient id="wj-cork" x2="1"><stop stopColor="#c98f5c" /><stop offset=".4" stopColor="#e8bd8c" /><stop offset="1" stopColor="#b57a49" /></linearGradient>
      <linearGradient id="wj-glass" x2="1" y2="1"><stop stopColor="#fff" stopOpacity=".75" /><stop offset=".35" stopColor="#fff" stopOpacity=".12" /><stop offset="1" stopColor="#ffb7cc" stopOpacity=".4" /></linearGradient>
    </defs>
    <ellipse cx="100" cy="226" rx="62" ry="7" fill="#7a4a30" opacity=".18" />
    <circle className={styles.glow} cx="100" cy="160" r="96" fill="url(#wj-glow)" />
    <g transform="rotate(5 100 40)"><path d="M66 22h68l-5 46H71z" fill="url(#wj-cork)" /><ellipse cx="100" cy="22" rx="34" ry="9" fill="#edc899" /><path d="M78 36h5M96 44h7M116 34h6M88 54h5M110 56h5" stroke="#9c6636" strokeWidth="2.500" strokeLinecap="round" opacity=".5" /></g>
    <path d="M70 62h60v18q46 22 46 74 0 66-76 66T24 154q0-52 46-74z" fill="#fff1cf" />
    {STARS.map((s, i) => <path key={i} d={STAR} fill={s.colour} stroke="#e79b3c" strokeOpacity=".45" strokeWidth=".8" transform={`translate(${s.x} ${s.y}) rotate(${s.tilt}) scale(${s.size}) translate(-12 -12)`} />)}
    <path d="M70 62h60v18q46 22 46 74 0 66-76 66T24 154q0-52 46-74z" fill="url(#wj-glass)" stroke="#fff" strokeWidth="3" />
    <path d="M42 122q-12 28 0 58M150 196q14-12 15-34" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".85" />
    <ellipse cx="100" cy="62" rx="33" ry="6" fill="none" stroke="#fff" strokeWidth="4" />
    <path d="M66 74q34 14 68 0v9q-34 14-68 0z" fill="#b99af0" />
    <path d="M82 84q-40-24-40-2 4 16 40 2zM84 84q36-26 38-4-2 16-38 4zM80 86l-14 34 12-4 6 9 4-38zM86 86l20 28-13-1-3 10-10-36z" fill="#c9aef8" stroke="#9a78dc" strokeWidth="1.500" strokeLinejoin="round" /><circle cx="84" cy="84" r="7" fill="#b08ef0" />
  </svg>
);
