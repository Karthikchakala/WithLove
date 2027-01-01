"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { Greeting } from "@/features/celebration/card";
import { orGiveUp } from "@/features/stage/orGiveUp";
import type { QualitySettings } from "@/features/stage/quality";
import type { Spot } from "./Gifts3D";
import styles from "./festival.module.css";

const Gifts3D = dynamic(() => orGiveUp(import("./Gifts3D")), { ssr: false });

/** Box, lid and ribbon colours, and what's inside. */
const GIFTS = [
  { id: "blessing", label: "First gift", box: "#c2185b", lid: "#e0407c", ribbon: "#f6c667", pattern: "dots" },
  { id: "sweets", label: "Second gift", box: "#2f7d6b", lid: "#43a08a", ribbon: "#ffb3c8", pattern: "stripes" },
  { id: "scratch", label: "Third gift", box: "#6a4bb0", lid: "#8a6ad0", ribbon: "#ffd98a", pattern: "stars" },
] as const;
export type GiftId = (typeof GIFTS)[number]["id"];

type Props = { greeting: Greeting; from: string | null; opened: readonly GiftId[]; onOpen: (id: GiftId) => void; onLast: () => void; quality: QualitySettings | null; onGiveUp: (reason: string) => void };

/** How long the lid takes to come off before the gift itself is shown, in milliseconds. */
const [OPENING, OPENING_FLAT] = [1900, 800];

/** Three boxes to open in any order, then one more. */
export function Gifts({ greeting, from, opened, onOpen, onLast, quality, onGiveUp }: Props) {
  const [showing, setShowing] = useState<GiftId | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  useEffect(() => { if (showing) dialog.current?.showModal(); }, [showing]);
  const boxes = useRef<HTMLDivElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [ready, setReady] = useState(false);
  const opening = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (opening.current && clearTimeout(opening.current)), []);
  useLayoutEffect(() => {
    const row = boxes.current!;
    const measure = () => {
      const [stage, ...buttons] = [...row.children] as HTMLElement[];
      // Not getBoundingClientRect, which an animation on the page could throw off.
      setSpots(buttons.map((b) => ({ x: b.offsetLeft + b.offsetWidth / 2 - stage!.offsetLeft, y: b.offsetTop + b.offsetHeight * 0.8 - stage!.offsetTop, width: b.offsetWidth })));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);
  const open = (id: GiftId) => {
    if (opening.current) return;
    if (opened.includes(id)) return setShowing(id);
    onOpen(id);
    // Long enough to watch the lid come off.
    opening.current = setTimeout(() => { opening.current = null; setShowing(id); }, quality ? OPENING : OPENING_FLAT);
  };
  const left = GIFTS.length - opened.length;

  return (
    <section className={styles.gifts}>
      <h1 ref={title} tabIndex={-1}>{left === 0 ? "One last surprise" : "Gifts for you"}</h1>
      <p role="status">{left === 0 ? "The biggest one. Ready?" : left === GIFTS.length ? "Tap a box to open it" : left === 1 ? "1 more to open" : `${left} more to open`}</p>
      <div ref={boxes} className={styles.boxes} data-3d={!!quality}>
        <div className={styles.stage} aria-hidden>
          {quality && <Gifts3D gifts={GIFTS.map((g) => ({ id: g.id, wrapping: g, open: opened.includes(g.id) }))} spots={spots} quality={quality} onReady={() => setReady(true)} onGiveUp={onGiveUp} />}
          {quality && !ready && <p>Wrapping your gifts</p>}
        </div>
        {GIFTS.map((g, i) => (
          <button key={g.id} data-open={opened.includes(g.id)} aria-label={`${g.label}${opened.includes(g.id) ? ", opened. Look again" : ""}`}
            style={{ "--box": g.box, "--lid": g.lid, "--ribbon": g.ribbon, "--wait": `${i * 0.5}s` } as CSSProperties}
            onClick={() => open(g.id)}>
            {!quality && <Box />}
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

/** Drawn boxes, for devices that don't show 3D. */
const Box = () => (
  <svg viewBox="0 0 130 140" aria-hidden>
    <ellipse cx="62" cy="128" rx="52" ry="8" fill="#000" opacity=".2" />
    <path d="M10 66l50-15 50 13-48 17z" fill="#4a2b1d" /><path d="M10 66l50-15v30z" fill="#e9dcc8" /><path d="M110 64L60 51v31z" fill="#cdbda6" />
    <g className={styles.tissue}><path d="M22 68l6-25 10 12 8-22 10 17 12-24 8 22 12-14 4 20 10-9-2 21-38 15z" fill="#fff" /><path d="M28 43l6 28 12-38 2 42 20-49-4 50 22-44-4 40 20-22-8 18z" fill="var(--ribbon)" opacity=".4" /></g>
    <path d="M10 66l52 15v50l-52-16z" fill="var(--box)" /><path d="M62 81l48-17v49l-48 18z" fill="var(--box)" /><path d="M62 81l48-17v49l-48 18z" opacity=".22" />
    <path d="M30 72l13 4v49l-13-4z" fill="var(--ribbon)" /><path d="M80 75l13-5v49l-13 5z" fill="var(--ribbon)" /><path d="M80 75l13-5v49l-13 5z" opacity=".18" />
    <g className={styles.lid}>
      <path d="M6 57l56 17v15L6 72z" fill="var(--lid)" /><path d="M62 74l53-19v15L62 89z" fill="var(--lid)" /><path d="M62 74l53-19v15L62 89z" opacity=".22" />
      <path d="M6 57l54-16 55 14-53 19z" fill="var(--lid)" /><path d="M6 57l54-16 55 14-53 19z" fill="#fff" opacity=".16" />
      <path d="M28 64l60-16 13 3-59 17v15l-14-4z" fill="var(--ribbon)" /><path d="M31 50l12-4 54 16v15l-13 4V66z" fill="var(--ribbon)" />
      <path d="M62 55C50 28 22 30 26 43c3 10 22 13 36 12zM62 55c8-28 38-30 36-16-2 11-22 17-36 16z" fill="var(--ribbon)" stroke="#0003" /><path d="M58 52C48 38 34 36 34 42c1 6 14 9 24 10zM66 52c8-15 24-20 24-13-1 7-14 12-24 13z" fill="#0003" /><ellipse cx="62" cy="54" rx="7" ry="6" fill="var(--ribbon)" stroke="#0003" />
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
