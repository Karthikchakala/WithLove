"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { HEART, Icon, ICONS, STAR } from "./parts";
import styles from "./claw.module.css";

const REACH = 88;
const COLOURS = ["#f78fb0", "#fbd68a", "#8fdcbc", "#b99af0", "#ff9d8a", "#fff3f0"];
/** The heap of sweets: x, y and size, fixed so it looks the same every time. */
const HEAP = Array.from({ length: 58 }, (_, i) => {
  const x = 46 + ((i * 47) % 229);
  const hill = 22 * Math.sin(((x - 40) / 240) * Math.PI);
  return { x, y: 252 - hill * 0.9 + ((i * 13) % 26), r: 6 + (i % 4) * 1.6, colour: COLOURS[i % COLOURS.length]!, kind: i % 5 };
}).sort((a, b) => a.y - b.y);
const BULBS = Array.from({ length: 13 }, (_, i) => {
  const angle = Math.PI * (1 - i / 12);
  return [160 + Math.cos(angle) * 132, 74 - Math.sin(angle) * 54] as const;
});

type Phase = "ready" | "down" | "up" | "won";

/** Steer the claw, press Grab, and win one reason at a time. Every try wins. */
export function ClawMachine({ reasons, from }: { reasons: string[]; from: string | null }) {
  const [asList, setAsList] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [x, setX] = useState(0);
  const [won, setWon] = useState(0);
  const [stick, setStick] = useState([0, 0]);
  const push = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const close = useRef<HTMLButtonElement>(null);
  const grab = useRef<HTMLButtonElement>(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (phase === "won") close.current?.focus({ preventScroll: true }); }, [phase]);

  const moving = stick[0] !== 0;
  useEffect(() => {
    if (!moving || phase !== "ready") return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const by = push.current * Math.min(50, now - last) * 0.16;
      last = now;
      setX((at) => Math.max(-REACH, Math.min(REACH, at + by)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [moving, phase]);

  const steer = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const [dx, dy] = [(e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5].map((v) => Math.max(-1, Math.min(1, v * 2))) as [number, number];
    push.current = dx;
    setStick([dx, dy]);
  };
  const letGo = () => { push.current = 0; setStick([0, 0]); };
  const nudge = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -14, ArrowRight: 14 }[e.key];
    if (!by) return;
    e.preventDefault();
    // Otherwise the arrows would also turn to the next step.
    e.stopPropagation();
    if (phase === "ready") setX((at) => Math.max(-REACH, Math.min(REACH, at + by)));
  };
  const drop = () => {
    if (phase !== "ready") return;
    letGo();
    setPhase("down");
    timers.current = [setTimeout(() => setPhase("up"), 900), setTimeout(() => { setPhase("won"); setWon((n) => n + 1); }, 1900)];
  };

  const prize = reasons[(won - 1 + reasons.length) % reasons.length]!;
  const colour = COLOURS[(phase === "won" ? won - 1 : won) % 5]!;
  const deep = phase === "down" ? 84 : 0;
  return (
    <div className={styles.step}>
      <header className={styles.bar}>
        <h2>What I love about you</h2>
        <button aria-pressed={!asList} onClick={() => setAsList(false)} aria-label="Play the claw machine"><Icon d={ICONS.game} /></button>
        <button aria-pressed={asList} onClick={() => setAsList(true)} aria-label="Read them as a list"><Icon d={ICONS.list} /></button>
      </header>

      {asList ? (
        <ol className={styles.list}>{reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ol>
      ) : (
        <>
          <svg className={styles.machine} viewBox="0 0 320 400" aria-hidden>
            <defs>
              <linearGradient id="cm-frame" x2="0" y2="1"><stop stopColor="#cdb2f7" /><stop offset="1" stopColor="#a985e6" /></linearGradient>
              <linearGradient id="cm-glass" x2="0" y2="1"><stop stopColor="#fff1f6" /><stop offset="1" stopColor="#ffd9e4" /></linearGradient>
              <linearGradient id="cm-metal" x2="1"><stop stopColor="#8f7aa8" /><stop offset=".45" stopColor="#f3ecff" /><stop offset="1" stopColor="#8d78a6" /></linearGradient>
              <radialGradient id="cm-ball" cx=".35" cy=".3"><stop stopColor="#fff" stopOpacity=".95" /><stop offset=".4" stopColor="#fff" stopOpacity=".12" /><stop offset="1" stopColor="#8a2c58" stopOpacity=".28" /></radialGradient>
              <radialGradient id="cm-bulb"><stop stopColor="#fffbe0" /><stop offset="1" stopColor="#ffd877" /></radialGradient>
              <pattern id="cm-stripe" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="20" height="10" fill="#fbb3c8" /><rect width="10" height="10" fill="#f794b4" /></pattern>
              <clipPath id="cm-window"><rect x="38" y="90" width="244" height="180" rx="10" /></clipPath>
            </defs>
            <ellipse cx="160" cy="390" rx="138" ry="8" fill="#6b3f77" opacity=".18" />
            <path d="M22 92Q22 8 160 8t138 84z" fill="url(#cm-frame)" />
            <path d="M40 92Q42 26 160 26t120 66z" fill="#9a74dc" opacity=".45" />
            {BULBS.map(([bx, by], i) => <circle key={i} className={styles.bulb} style={{ animationDelay: `${(i % 2) * 0.6}s` }} cx={bx} cy={by} r="5" fill="url(#cm-bulb)" />)}
            <rect x="82" y="42" width="156" height="34" rx="17" fill="#fffaf4" stroke="#f3a6bd" strokeWidth="2" />
            <text x="160" y="66" textAnchor="middle" className={styles.sign}>· Love prizes ·</text>
            <rect x="20" y="84" width="280" height="196" rx="14" fill="url(#cm-frame)" />
            <rect x="38" y="90" width="244" height="180" rx="10" fill="url(#cm-glass)" />
            <g clipPath="url(#cm-window)">
              <path d="M38 98h244" stroke="#b49bd6" strokeWidth="6" /><path d="M38 96.500h244" stroke="#f1e8ff" strokeWidth="2" />
              {HEAP.map((p, i) => <Sweet key={i} {...p} />)}
              <Bear x={104} y={214} /><Cupcake x={218} y={216} />
              <g className={styles.claw} data-phase={phase} style={{ transform: `translate(${160 + x}px, ${deep}px)` }}>
                <path d="M0-110V124" stroke="#a78bd0" strokeWidth="4" />
                <rect x="-13" y="108" width="26" height="11" rx="4" fill="#c9aef4" stroke="#9673d6" />
                <circle cy="126" r="9" fill="url(#cm-metal)" />
                {(phase === "up" || phase === "won") && <g><circle cy="152" r="15" fill={colour} /><circle cy="152" r="15" fill="url(#cm-ball)" /><path d={HEART} transform="translate(-8 144) scale(.66)" fill="#fff" /></g>}
                <g fill="none" stroke="#a78bd0" strokeWidth="4.500" strokeLinecap="round">
                  <path className={styles.left} d="M-5 129q-20 10-15 33l8 6" /><path className={styles.right} d="M5 129q20 10 15 33l-8 6" /><path d="M0 132v14" />
                </g>
              </g>
              <path d="M58 90h26L52 270H38V160z" fill="#fff" opacity=".28" />
            </g>
            <path d="M14 280h292l8 26a8 8 0 0 1-8 10H14a8 8 0 0 1-8-10z" fill="#ffc9d8" /><path d="M6 306h308v4a8 8 0 0 1-8 6H14a8 8 0 0 1-8-6z" fill="#ee8fae" />
            <ellipse cx="62" cy="300" rx="17" ry="5" fill="#4a3158" /><path d={`M62 298l${stick[0]! * 9}-20`} stroke="#5d4170" strokeWidth="5" strokeLinecap="round" /><circle cx={62 + stick[0]! * 9} cy="275" r="9" fill="#cf2450" /><circle cx={59 + stick[0]! * 9} cy="272" r="3" fill="#fff" opacity=".6" />
            <ellipse cx="250" cy="300" rx="19" ry="6" fill="#a63b5e" /><ellipse cx="250" cy={phase === "ready" ? 295 : 298} rx="17" ry="6" fill="#ff7a8f" />
            <path d="M20 316h280v62a10 10 0 0 1-10 10H30a10 10 0 0 1-10-10z" fill="url(#cm-stripe)" />
            <rect x="196" y="328" width="76" height="46" rx="6" fill="#4b2d5c" /><path d="M202 334h64v26q-32 8-64 0z" fill="#fff" opacity=".16" />
            <rect x="46" y="332" width="34" height="26" rx="4" fill="#fffaf4" /><path d="M56 345h14" stroke="#4b2d5c" strokeWidth="3" />
          </svg>
          <div className={styles.panel}>
            <button className={styles.stick} aria-label="Joystick. Use the left and right arrow keys" onKeyDown={nudge} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); steer(e); }} onPointerMove={steer} onPointerUp={letGo} onPointerCancel={letGo}>
              <span style={{ transform: `translate(${stick[0]! * 34}%, ${stick[1]! * 34}%)` }} />
            </button>
            <p role="status">{phase === "ready" ? (won === 0 ? "Move the joystick, then press Grab" : won >= reasons.length ? "You've won them all!" : `${won} of ${reasons.length} won. Try again!`) : phase === "won" ? "" : "Got one…"}</p>
            <button ref={grab} className={styles.grab} onClick={drop} disabled={phase !== "ready"}>Grab</button>
          </div>
          {phase === "won" && (
            <div className={styles.prize} role="dialog" aria-label="Your prize" onKeyDown={(e) => e.key === "Escape" && setPhase("ready")}>
              <div>
                <svg viewBox="0 0 24 24" aria-hidden><path d={STAR} fill={colour} /></svg>
                <p>{prize}</p>
                {from && <small>{from}</small>}
                <button ref={close} onClick={() => { setPhase("ready"); requestAnimationFrame(() => grab.current?.focus({ preventScroll: true })); }}>{won >= reasons.length ? "Lovely" : "Win another"}</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Sweet({ x, y, r, colour, kind }: (typeof HEAP)[number]) {
  if (kind === 1) return <g transform={`translate(${x - r} ${y - r}) scale(${r / 11}) rotate(${(x % 40) - 20} 12 12)`}><path d={HEART} fill={colour} stroke="#b5476f" strokeOpacity=".25" /></g>;
  if (kind === 3) return <g transform={`rotate(${x % 60} ${x} ${y})`}><path d={`M${x - r} ${y}l-7-5v10zM${x + r} ${y}l7-5v10z`} fill={colour} /><circle cx={x} cy={y} r={r} fill={colour} /><circle cx={x} cy={y} r={r} fill="url(#cm-ball)" /></g>;
  return <><circle cx={x} cy={y} r={r} fill={colour} /><circle cx={x} cy={y} r={r} fill="url(#cm-ball)" /></>;
}

const Bear = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#f7c9a4">
    <circle cx="-15" cy="-24" r="8" /><circle cx="15" cy="-24" r="8" /><circle cx="-15" cy="-24" r="4" fill="#f79ab4" /><circle cx="15" cy="-24" r="4" fill="#f79ab4" />
    <ellipse cy="14" rx="19" ry="18" /><circle cy="-12" r="20" /><circle cy="-12" r="20" fill="url(#cm-ball)" opacity=".6" />
    <ellipse cy="-6" rx="8" ry="6" fill="#fff3e6" /><circle cx="-7" cy="-15" r="2.200" fill="#4a3035" /><circle cx="7" cy="-15" r="2.200" fill="#4a3035" /><path d="M-2.500-8h5L0-5z" fill="#4a3035" />
    <path d="M-12 8q12 8 24 0l2 6q-14 8-28 0z" fill="#d42a55" />
  </g>
);
const Cupcake = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-20 2h40l-6 28h-28z" fill="#b99af0" /><path d="M-12 2l3 28M0 2v28M12 2l-3 28" stroke="#9673d6" strokeWidth="2" />
    <path d="M-24 4q-4-14 9-15-2-12 15-14 17 2 15 14 13 1 9 15z" fill="#ffc2d2" /><path d="M-24 4q-4-14 9-15-2-12 15-14 17 2 15 14 13 1 9 15z" fill="url(#cm-ball)" opacity=".55" /><circle cy="-27" r="6" fill="#d42a55" />
  </g>
);
