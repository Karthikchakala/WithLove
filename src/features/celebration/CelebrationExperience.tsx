"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useSong } from "@/features/gift/useSong";
import { World } from "@/features/gift/World";
import { useQuality } from "@/features/stage/useQuality";
import { TEMPLATES } from "@/templates/registry";
import { SCENES } from "@/templates/scenes";
import type { SceneCard } from "./card";
import styles from "./celebration.module.css";

/** Matches the doors' animation in the stylesheet. */
const OPENING_MS = 1700;

/** A pair of painted doors that part on the festival, anniversary or occasion behind them. */
export function CelebrationExperience({ card, onBegin }: { card: SceneCard; onBegin?: () => Promise<void> }) {
  const [phase, setPhase] = useState<"closed" | "opening" | "open">("closed");
  const quality = useQuality();
  const song = useSong(card.track);
  const template = TEMPLATES.find((t) => t.id === card.templateId)!;
  const has3D = quality.settings !== null;

  // Fetched while they read the invitation, so the scene is ready behind the doors.
  useEffect(() => {
    if (has3D) void Promise.all([import("@/templates/Gift3D"), SCENES[template.id]?.()]).catch(() => {});
  }, [has3D, template]);
  useEffect(() => {
    if (phase !== "opening") return;
    const timer = setTimeout(() => setPhase("open"), OPENING_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  const open = () => {
    if (phase !== "closed") return;
    setPhase("opening");
    song.play();
    // Their page matters more than our tracking, so a failure here is ignored.
    void onBegin?.().catch(() => {});
  };

  const [door, accent] = template.doors ?? ["#7d1b45", "#f1b94b"];
  return (
    <>
      {phase !== "closed" && (
        <World template={template} gift={card} heading={card.heading} notes={card.notes} spell={card.spell} song={song} quality={quality.settings} onGiveUp={quality.giveUp} />
      )}
      {phase !== "open" && (
        <div className={styles.doors} data-opening={phase === "opening"} style={{ "--door": door, "--accent": accent } as CSSProperties} role={phase === "closed" ? "main" : undefined} aria-hidden={phase === "opening"}>
          <div className={styles.door}><Pattern /></div>
          <div className={styles.door}><Pattern /></div>
          <div className={styles.words}>
            <h1>{card.invitation}</h1>
            <button onClick={open} disabled={!quality.ready || phase === "opening"}>
              Open the doors
            </button>
          </div>
        </div>
      )}
    </>
  );
}

const turns = (count: number) => Array.from({ length: count }, (_, i) => (360 / count) * i);

/** A flower-like pattern in the style of a floor rangoli. Each door shows half. */
export function Pattern() {
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinejoin="round">
        {turns(16).map((a) => <path key={a} transform={`rotate(${a})`} d="M0-62C13-70 13-84 0-96C-13-84-13-70 0-62Z" />)}
        {turns(16).map((a) => <circle key={a} transform={`rotate(${a + 11.25})`} cy={-90} r={2} fill="currentColor" />)}
        <circle r={60} />
        <circle r={56} />
        {turns(12).map((a) => <path key={a} transform={`rotate(${a})`} d="M0-26C16-36 15-46 0-55C-15-46-16-36 0-26Z" />)}
        {turns(12).map((a) => <path key={a} transform={`rotate(${a})`} d="M0-34C6-39 6-44 0-49C-6-44-6-39 0-34Z" fill="currentColor" />)}
        <circle r={25} />
        {turns(8).map((a) => <path key={a} transform={`rotate(${a})`} d="M0-6C9-11 8-18 0-23C-8-18-9-11 0-6Z" fill="currentColor" />)}
      </g>
    </svg>
  );
}
