"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { Greeting } from "@/features/celebration/card";
import styles from "./festival.module.css";

/** Box, lid and ribbon colours, and what's inside. */
const GIFTS = [
  { id: "blessing", label: "First gift", box: "#c2185b", lid: "#e0407c", ribbon: "#f6c667" },
  { id: "sweets", label: "Second gift", box: "#2f7d6b", lid: "#43a08a", ribbon: "#ffe0e9" },
  { id: "scratch", label: "Third gift", box: "#6a4bb0", lid: "#8a6ad0", ribbon: "#ffd98a" },
] as const;
export type GiftId = (typeof GIFTS)[number]["id"];

type Props = { greeting: Greeting; from: string | null; opened: readonly GiftId[]; onOpen: (id: GiftId) => void; onLast: () => void };

/** Three boxes to open in any order, then one more. */
export function Gifts({ greeting, from, opened, onOpen, onLast }: Props) {
  const [showing, setShowing] = useState<GiftId | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  useEffect(() => { if (showing) dialog.current?.showModal(); }, [showing]);
  const left = GIFTS.length - opened.length;

  return (
    <section className={styles.gifts}>
      <h1 ref={title} tabIndex={-1}>{left === 0 ? "One last surprise" : "Gifts for you"}</h1>
      <p role="status">{left === 0 ? "The biggest one. Ready?" : left === GIFTS.length ? "Tap a box to open it" : left === 1 ? "1 more to open" : `${left} more to open`}</p>
      <div className={styles.boxes}>
        {GIFTS.map((g, i) => (
          <button key={g.id} data-open={opened.includes(g.id)} aria-label={`${g.label}${opened.includes(g.id) ? ", opened. Look again" : ""}`}
            style={{ "--box": g.box, "--lid": g.lid, "--ribbon": g.ribbon, "--wait": `${i * 0.5}s` } as CSSProperties}
            onClick={() => { onOpen(g.id); setShowing(g.id); }}>
            <Box />
          </button>
        ))}
      </div>
      <button className={left === 0 ? styles.last : styles.skip} onClick={onLast}>{left === 0 ? "Open the last surprise" : "Skip to the last surprise"}</button>

      <dialog ref={dialog} className={styles.surprise} onClose={() => setShowing(null)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} aria-label="Your gift">
        {showing && (
          <div>
            {showing === "blessing" && <Found title="A blessing for you"><p className={styles.blessing}>{greeting.blessing}</p></Found>}
            {showing === "sweets" && <Sweets />}
            {showing === "scratch" && <Scratch text={greeting.surprise ?? greeting.lucky} over={greeting.surprise ? (from ? `A surprise from ${from}` : "A surprise for you") : "Your word for the days ahead"} />}
            <button className={styles.keep} autoFocus onClick={() => dialog.current?.close()}>Keep it</button>
          </div>
        )}
      </dialog>
    </section>
  );
}

const Found = ({ title, children }: { title: string; children: ReactNode }) => <><h2>{title}</h2>{children}</>;

const Box = () => (
  <svg viewBox="0 0 120 130" aria-hidden>
    <ellipse cx="60" cy="122" rx="44" ry="5" fill="#000" opacity=".16" />
    <g className={styles.shine}><path d="M60 64L20 4h80z" fill="#fff3b8" opacity=".55" /><path d="M60 64L42 0h36z" fill="#fff" opacity=".6" /></g>
    <path d="M20 62h80v54a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="var(--box)" /><path d="M52 62h16v60H52z" fill="var(--ribbon)" /><path d="M20 62h80v7H20z" opacity=".18" />
    <g className={styles.lid}>
      <path d="M60 44C52 22 27 18 28 32c1 10 19 13 32 12zM60 44c8-22 33-26 32-12-1 10-19 13-32 12z" fill="none" stroke="var(--ribbon)" strokeWidth="6" strokeLinejoin="round" />
      <rect x="14" y="44" width="92" height="20" rx="4" fill="var(--lid)" /><path d="M51 44h18v20H51z" fill="var(--ribbon)" />
    </g>
  </svg>
);

const SWEETS = [["Joy", "#f2a33a"], ["Peace", "#f7d6c0"], ["Health", "#8fc97a"], ["Luck", "#f2a33a"], ["Laughter", "#e9829f"], ["Love", "#f7d6c0"]] as const;

/** A box of sweets. Each one tapped leaves a good word behind. */
function Sweets() {
  const [eaten, setEaten] = useState<number[]>([]);
  return (
    <Found title="A box of sweets">
      <p role="status">{eaten.length === SWEETS.length ? "All yours. May every one come true." : "Tap each one to taste it"}</p>
      <div className={styles.sweets}>
        {SWEETS.map(([word, colour], i) => {
          const gone = eaten.includes(i);
          return (
            <button key={word} disabled={gone} aria-label={gone ? word : `Taste sweet ${i + 1}`} onClick={() => setEaten((now) => [...now, i])} style={{ "--sweet": colour } as CSSProperties}>
              {gone ? <b>{word}</b> : <i />}
            </button>
          );
        })}
      </div>
    </Found>
  );
}

const ACROSS = 8, DOWN = 4;

/** Rub the gold away to read what's underneath. The button does it for anyone who can't rub. */
function Scratch({ text, over }: { text: string; over: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rubbed = useRef(new Set<number>());
  const last = useRef<[number, number] | null>(null);
  const [clear, setClear] = useState(false);

  useEffect(() => {
    const c = canvas.current!;
    const pen = c.getContext("2d");
    if (!pen) return setClear(true);
    const scale = Math.min(2, devicePixelRatio);
    c.width = c.clientWidth * scale;
    c.height = c.clientHeight * scale;
    const gold = pen.createLinearGradient(0, 0, c.width, c.height);
    for (const [at, colour] of [[0, "#d99a2b"], [0.35, "#ffe39a"], [0.6, "#e0a53a"], [1, "#ffdc85"]] as const) gold.addColorStop(at, colour);
    pen.fillStyle = gold;
    pen.fillRect(0, 0, c.width, c.height);
    pen.fillStyle = "#7a4b0c";
    pen.font = `700 ${16 * scale}px system-ui, sans-serif`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText("Scratch here", c.width / 2, c.height / 2);
    pen.globalCompositeOperation = "destination-out";
    pen.lineWidth = 38 * scale;
    pen.lineCap = pen.lineJoin = "round";
  }, []);

  const rub = (e: PointerEvent<HTMLCanvasElement>) => {
    // A mouse only scratches while its button is down.
    if (clear || (e.type === "pointermove" && !last.current)) return;
    const c = e.currentTarget;
    const pen = c.getContext("2d")!;
    const area = c.getBoundingClientRect();
    const [x, y] = [(e.clientX - area.left) / area.width, (e.clientY - area.top) / area.height];
    const [fromX, fromY] = last.current ?? [x, y];
    pen.beginPath();
    pen.moveTo(fromX * c.width, fromY * c.height);
    pen.lineTo(x * c.width + 0.1, y * c.height);
    pen.stroke();
    last.current = [x, y];
    // A quick swipe reports only a few points, so everything between them counts too.
    for (let i = 0; i <= ACROSS; i++) {
      const [atX, atY] = [fromX + ((x - fromX) * i) / ACROSS, fromY + ((y - fromY) * i) / ACROSS];
      if (atX >= 0 && atX < 1 && atY >= 0 && atY < 1) rubbed.current.add(Math.floor(atY * DOWN) * ACROSS + Math.floor(atX * ACROSS));
    }
    if (rubbed.current.size > ACROSS * DOWN * 0.45) setClear(true);
  };
  const stop = () => { last.current = null; };

  return (
    <Found title={over}>
      <div className={styles.scratch} data-clear={clear} role="status">
        <p aria-hidden={!clear}>{text}</p>
        <canvas ref={canvas} aria-hidden onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); rub(e); }} onPointerMove={rub} onPointerUp={stop} onPointerCancel={stop} />
      </div>
      <button className={styles.reveal} disabled={clear} onClick={() => setClear(true)}>{clear ? "It's all yours" : "Show me"}</button>
    </Found>
  );
}
