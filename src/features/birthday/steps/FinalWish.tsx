"use client";

import dynamic from "next/dynamic";
import { LogoMark, Wordmark } from "@/components/Brand";
import { ThemeButton } from "@/components/ThemeButton";
import { orGiveUp } from "@/features/stage/orGiveUp";
import type { QualitySettings } from "@/features/stage/quality";
import { Icon, ICONS, type IconName } from "./parts";
import styles from "./wish.module.css";

const Age3D = dynamic(() => orGiveUp(import("../Age3D")), { ssr: false });

type Props = {
  name: string;
  from: string | null;
  age: number | null;
  quality: QualitySettings | null;
  onGiveUp: (reason: string) => void;
  /** Every step, so they can go straight back to one. */
  steps: { label: string; icon: IconName }[];
  onGo: (step: number) => void;
  onAgain: () => void;
};

export function FinalWish({ name, from, age, quality, onGiveUp, steps, onGo, onAgain }: Props) {
  return (
    <div className={styles.step}>
      <div className={styles.balloons} aria-hidden>
        {age === null ? <LogoMark size={120} /> : quality ? <div><Age3D quality={quality} age={age} measure={false} onGiveUp={onGiveUp} /></div> : <b>{age}</b>}
      </div>
      <p className={styles.over}>Make a wish</p>
      <h2>Happy birthday, <span>{name}!</span></h2>
      <p className={styles.love}>With all my love{from && `, ${from}`}</p>
      <ul>{steps.map((step, i) => <li key={step.label}><button onClick={() => onGo(i)} aria-label={`Go back to ${step.label}`} title={step.label}><Icon d={ICONS[step.icon]} /></button></li>)}</ul>
      <button className={styles.again} onClick={onAgain}><Icon d={ICONS.again} /> Watch again</button>
      <footer><LogoMark size={24} /><Wordmark /><ThemeButton /></footer>
    </div>
  );
}
