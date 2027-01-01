"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Party } from "@/components/Party";
import { Confetti, Icon, ICONS } from "@/features/birthday/steps/parts";
import { onStepChange, stepForward } from "@/features/birthday/stepHistory";
import { Pattern } from "@/features/celebration/CelebrationExperience";
import type { Greeting, SceneCard } from "@/features/celebration/card";
import { useSong } from "@/features/gift/useSong";
import { World } from "@/features/gift/World";
import { useQuality } from "@/features/stage/useQuality";
import { TEMPLATES } from "@/templates/registry";
import { SCENES } from "@/templates/scenes";
import { Emblem } from "./Emblem";
import { Clock, Divider, Frame } from "./Ornaments";
import styles from "./festival.module.css";

const [FRONT, CARD, LAST] = [0, 1, 2];

/** One vintage greeting card for every festival: sealed, then open, then the festival's 3D scene. */
export function FestivalExperience({ card, greeting, onBegin }: { card: SceneCard; greeting: Greeting; onBegin?: () => Promise<void> }) {
  const [step, setStep] = useState(FRONT);
  const quality = useQuality();
  const song = useSong(card.track);
  const title = useRef<HTMLHeadingElement>(null);
  const template = TEMPLATES.find((t) => t.id === card.templateId)!;
  const has3D = quality.settings !== null;

  // A page left open since there were more steps could still remember a later one.
  useEffect(() => onStepChange((to) => setStep(Math.min(to, LAST))), []);
  // Fetched while they read the card, so the last surprise opens at once.
  useEffect(() => {
    if (has3D && step === CARD) void Promise.all([import("@/templates/Gift3D"), SCENES[template.id]?.()]).catch(() => {});
  }, [has3D, step, template]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (step === CARD) title.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (to: number) => {
    stepForward(to);
    setStep(to);
  };
  const open = () => {
    if (step !== FRONT) return;
    // A reload keeps the old place in history; this starts it again from the front.
    history.replaceState({ giftStep: FRONT }, "");
    go(CARD);
    song.play();
    // Their card matters more than our tracking, so a failure here is ignored.
    void onBegin?.().catch(() => {});
  };

  const sound = step !== FRONT && !song.broken && (
    <button className={styles.sound} data-low={step === LAST} onClick={song.playing ? song.pause : song.play} aria-label={song.playing ? "Pause the music" : "Play the music"}><Icon d={song.playing ? ICONS.pause : ICONS.song} /></button>
  );
  // Their message was already read inside the card, and the music plays on with only its small button.
  if (step === LAST) return (
    <>
      <World template={template} gift={{ ...card, message: null, track: null }} heading={card.heading} notes={card.notes} spell={card.spell} song={song} quality={quality.settings} onGiveUp={quality.giveUp} />
      {sound}
    </>
  );

  const [door, accent] = template.doors ?? ["#7d1b45", "#f1b94b"];
  const isOpen = step === CARD;
  const year = /^\d{4}$/.test(card.spell ?? "") ? card.spell : null;
  return (
    <main className={styles.page} data-text={template.sky?.text} style={{ "--door": door, "--accent": accent, background: template.sky?.background } as CSSProperties}>
      <div className={styles.rays} aria-hidden />
      <Party />
      <div className={styles.desk}>
        {!isOpen && (
          <div className={styles.invitation}>
            <h1>{card.invitation}</h1>
            {card.from && <p>by {card.from}</p>}
          </div>
        )}
        <div className={styles.card} data-open={isOpen}>
          <div className={styles.inside} inert={!isOpen}>
            <Frame className={styles.frame} />
            {card.notes.map((note) => <p key={note.text} lang={note.lang} className={styles.note}>{note.text}</p>)}
            <Divider className={styles.divider} />
            <p className={styles.message}>{greeting.inside}</p>
            {greeting.ps && <p className={styles.ps}>P.S. {greeting.ps}</p>}
            {card.from && <p className={styles.from}>by {card.from}</p>}
          </div>
          <div className={styles.leaf}>
            <button className={styles.cover} onClick={open} disabled={!quality.ready || isOpen} tabIndex={-1} aria-hidden>
              <Frame className={styles.frame} />
              <span className={styles.medal}><span className={styles.pattern}><Pattern /></span><span className={styles.emblem}><Emblem id={greeting.festival} /></span></span>
              <span className={styles.wishes}>Warm Wishes</span>
              <span className={styles.seal}><Icon d={ICONS.heart} /></span>
            </button>
            {/* The back of the cover, which faces them once it has turned. */}
            <div className={styles.picture} inert={!isOpen}>
              <span className={styles.burst} aria-hidden />
              <Frame className={styles.frame} />
              {greeting.festival === "new-year"
                ? <Clock className={styles.rising} hour={styles.hour!} minute={styles.minute!} />
                : <span className={`${styles.rising} ${styles.badge}`}><Emblem id={greeting.festival} /></span>}
              <h1 ref={title} tabIndex={-1}>{card.heading}</h1>
              {year && <p className={styles.year}><span>{year}</span></p>}
            </div>
          </div>
        </div>
        {isOpen
          ? <button className={`${styles.next} ${styles.later}`} onClick={() => go(LAST)}>One more surprise</button>
          : <button className={styles.next} onClick={open} disabled={!quality.ready}>Open the card</button>}
      </div>
      {isOpen && <Confetti />}
      {sound}
    </main>
  );
}
