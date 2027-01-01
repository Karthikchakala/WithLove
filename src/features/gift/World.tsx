"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Party } from "@/components/Party";
import { orGiveUp } from "@/features/stage/orGiveUp";
import type { QualitySettings } from "@/features/stage/quality";
import type { Template } from "@/templates/registry";
import type { Gift } from "./content";
import { Closing } from "./Closing";
import { Gallery } from "./Gallery";
import { SongPlayer } from "./SongPlayer";
import type { useSong } from "./useSong";
import styles from "./world.module.css";

const Gift3D = dynamic(() => orGiveUp(import("@/templates/Gift3D")), { ssr: false });

type Props = {
  template: Template;
  gift: Omit<Gift, "name"> & { name: string | null };
  heading: string;
  notes?: { text: string; lang?: string }[];
  /** Something for the scene to spell out instead of their name. */
  spell?: string | null;
  song: ReturnType<typeof useSong>;
  /** Null when this device can't run 3D. Everything else still shows. */
  quality: QualitySettings | null;
  onGiveUp: (reason: string) => void;
};

/** A full-screen 3D scene, with their message and photos below it. */
export function World({ template, gift, heading: words, notes = [], spell = null, song, quality, onGiveUp }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const scene = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const [settled, setSettled] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
    // Loading always drops frames; judging speed then would lower quality for nothing.
    const timer = setTimeout(() => setSettled(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  // A long name or greeting takes more room, so the scene starts where the words end.
  useLayoutEffect(() => {
    const words = header.current!;
    const observer = new ResizeObserver(() => scene.current?.style.setProperty("--head", `${words.offsetTop + words.offsetHeight}px`));
    observer.observe(words);
    return () => observer.disconnect();
  }, []);

  const next = gift.message ? { id: "message", label: "Read your message" } : gift.photos.length > 0 ? { id: "photos", label: "See your photos" } : null;
  return (
    <main className={styles.world}>
      <Party pinned />
      <section ref={scene} className={styles.scene} data-text={template.sky?.text} data-flat={!quality} style={{ background: template.sky?.background }}>
        <Party />
        {quality && (
          <div className={styles.canvas}>
            <Gift3D templateId={template.id} photos={gift.photos} spell={spell ?? gift.name} quality={quality} measure={settled} onGiveUp={onGiveUp} onReady={() => setReady(true)} />
          </div>
        )}
        {quality && !ready && <p className={styles.loading} role="status">Setting up your surprise</p>}
        <header ref={header}>
          <h1 ref={heading} tabIndex={-1}>{words}</h1>
          {notes.map((note) => <p key={note.text} lang={note.lang}>{note.text}</p>)}
          {!gift.message && gift.from && <p>{gift.name ? "From" : "by"} {gift.from}</p>}
        </header>
        <div className={styles.controls}>
          {quality && template.hint && <p>{template.hint}</p>}
          {gift.track && <SongPlayer track={gift.track} song={song} />}
          {next && (
            <a className={styles.next} href={`#${next.id}`}>
              {next.label}
            </a>
          )}
        </div>
      </section>
      {gift.message && (
        <section id="message" className={styles.message}>
          <p>{gift.message}</p>
          {gift.from && <p className={styles.signature}>{gift.from}</p>}
        </section>
      )}
      {gift.photos.length > 0 && <Gallery id="photos" photos={gift.photos} />}
      <Closing name={gift.name} from={gift.from} />
    </main>
  );
}
