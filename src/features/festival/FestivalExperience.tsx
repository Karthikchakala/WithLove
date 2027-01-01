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
import { Gifts, type GiftId } from "./Gifts";
import styles from "./festival.module.css";

const [FRONT, CARD, GIFTS, LAST] = [0, 1, 2, 3];

/** One greeting card for every festival, in its own colours: the card, three gifts, then the festival's 3D scene. */
export function FestivalExperience({ card, greeting, onBegin }: { card: SceneCard; greeting: Greeting; onBegin?: () => Promise<void> }) {
  const [step, setStep] = useState(FRONT);
  const [opened, setOpened] = useState<GiftId[]>([]);
  const quality = useQuality();
  const song = useSong(card.track);
  const title = useRef<HTMLHeadingElement>(null);
  const template = TEMPLATES.find((t) => t.id === card.templateId)!;
  const has3D = quality.settings !== null;

  useEffect(() => onStepChange(setStep), []);
  // Fetched while they read the card, so the gifts and the last surprise open at once.
  useEffect(() => {
    if (has3D && step === CARD) void Promise.all([import("./Gifts3D"), import("@/templates/Gift3D"), SCENES[template.id]?.()]).catch(() => {});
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

  // Their message was already read inside the card.
  if (step === LAST) return <World template={template} gift={{ ...card, message: null }} heading={card.heading} notes={card.notes} spell={card.spell} song={song} quality={quality.settings} onGiveUp={quality.giveUp} />;

  const [door, accent] = template.doors ?? ["#7d1b45", "#f1b94b"];
  const isOpen = step === CARD;
  return (
    <main className={styles.page} data-text={template.sky?.text} style={{ "--door": door, "--accent": accent, background: template.sky?.background } as CSSProperties}>
      <div className={styles.rays} aria-hidden />
      <Party />
      {step === GIFTS ? (
        <Gifts greeting={greeting} from={card.from} opened={opened} onOpen={(id) => setOpened((now) => (now.includes(id) ? now : [...now, id]))} onLast={() => go(LAST)} quality={quality.settings} onGiveUp={quality.giveUp} />
      ) : (
        <div className={styles.desk}>
          {!isOpen && <h1 className={styles.invitation}>{card.invitation}</h1>}
          <div className={styles.card} data-open={isOpen}>
            <div className={styles.inside} inert={!isOpen}>
              <div>
                <span className={styles.small}><Emblem id={greeting.festival} /></span>
                <h1 ref={title} tabIndex={-1}>{card.heading}</h1>
                {card.notes.map((note) => <p key={note.text} lang={note.lang} className={styles.note}>{note.text}</p>)}
                <hr />
                <p className={styles.message}>{greeting.inside}</p>
                {card.from && <p className={styles.from}>{card.from}</p>}
              </div>
            </div>
            <button className={styles.cover} onClick={open} disabled={!quality.ready || isOpen} tabIndex={-1} aria-hidden>
              <span className={styles.pattern}><Pattern /></span>
              <span className={styles.emblem}><Emblem id={greeting.festival} /></span>
            </button>
          </div>
          {isOpen
            ? <button className={styles.next} onClick={() => go(GIFTS)}><Icon d={ICONS.gift} /> Open your gifts</button>
            : <button className={styles.next} onClick={open} disabled={!quality.ready}>Open the card</button>}
        </div>
      )}
      {step !== FRONT && <Confetti key={`${step} ${opened.length}`} />}
      {step !== FRONT && !song.broken && (
        <button className={styles.sound} onClick={song.playing ? song.pause : song.play} aria-label={song.playing ? "Pause the music" : "Play the music"}><Icon d={song.playing ? ICONS.pause : ICONS.song} /></button>
      )}
    </main>
  );
}
