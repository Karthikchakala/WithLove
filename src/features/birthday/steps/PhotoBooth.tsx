"use client";

import { useEffect, useRef, useState } from "react";
import { Gallery, type GiftPhoto } from "@/features/gift/Gallery";
import { Heading, HEART } from "./parts";
import styles from "./booth.module.css";

/** Prints their photos one at a time, or shows them all together. */
export function PhotoBooth({ photos }: { photos: GiftPhoto[] }) {
  const [open, setOpen] = useState(false);
  const [printed, setPrinted] = useState(0);
  const [flash, setFlash] = useState(false);
  const [all, setAll] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const curtain = setTimeout(() => setOpen(true), 900);
    return () => { clearTimeout(curtain); clearTimeout(timer.current); };
  }, []);

  const print = () => {
    if (flash) return;
    setOpen(true);
    setFlash(true);
    timer.current = setTimeout(() => { setFlash(false); setPrinted((n) => (n % photos.length) + 1); }, 650);
  };

  if (all) {
    return (
      <div className={styles.all}>
        <Gallery id="photos" title="Our moments" photos={photos} />
        <button className={styles.plain} onClick={() => setAll(false)}>Back to the booth</button>
      </div>
    );
  }
  const photo = photos[printed - 1];
  const upcoming = photos[printed % photos.length];
  return (
    <div className={styles.step}>
      <Heading over="Say cheese!">Our moments</Heading>
      <div className={styles.booth}>
        <div className={styles.sign}><span>Photo booth</span></div>
        <div className={styles.awning} />
        <div className={styles.body}>
          <div className={styles.window} data-open={open}>
            <Camera />
            <p>{printed ? "Smile! One more?" : "Your photos will print here"}</p>
            <i /><i />
            {flash && <b />}
          </div>
          <div className={styles.lights} aria-hidden><i /><i /><i /><i /></div>
          <div className={styles.slot} />
          {photo && (
            <figure key={printed} className={styles.print}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt={`Photo ${printed} of ${photos.length}`} width={photo.width} height={photo.height} />
            </figure>
          )}
          <span className={styles.plate} aria-hidden><svg viewBox="0 0 24 24"><path d="M7 3h10v5H7zM7 9.500h10v5H7zM7 16h10v5H7z" /></svg></span>
          <span className={styles.plate} aria-hidden><svg viewBox="0 0 24 24"><path d={HEART} /></svg></span>
        </div>
        {/* Fetched early, so the next print slides out complete. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {upcoming && <img src={upcoming.src} alt="" hidden />}
      </div>
      <div className={styles.buttons}>
        <button onClick={print} disabled={flash}>{printed === 0 ? "Print a photo" : printed < photos.length ? `Print the next (${printed} of ${photos.length})` : "Print them again"}</button>
        <button className={styles.plain} onClick={() => setAll(true)}>See all</button>
      </div>
    </div>
  );
}

const Camera = () => (
  <svg viewBox="0 0 120 84" aria-hidden>
    <defs><linearGradient id="pb-body" x2="0" y2="1"><stop stopColor="#a9ecd0" /><stop offset="1" stopColor="#6cc7a2" /></linearGradient><radialGradient id="pb-lens" cx=".4" cy=".35"><stop stopColor="#b9a4ff" /><stop offset=".45" stopColor="#4a3a86" /><stop offset="1" stopColor="#1d1536" /></radialGradient></defs>
    <rect x="30" y="4" width="24" height="12" rx="4" fill="#58b08d" /><rect x="8" y="12" width="104" height="66" rx="13" fill="url(#pb-body)" /><rect x="16" y="20" width="28" height="15" rx="4" fill="#fffbe8" /><circle cx="22" cy="62" r="4" fill="#e5355c" />
    <circle cx="74" cy="46" r="25" fill="#f6fffb" /><circle cx="74" cy="46" r="19" fill="url(#pb-lens)" /><circle cx="67" cy="38" r="5" fill="#fff" opacity=".85" /><path d={HEART} transform="translate(94 14) scale(.6)" fill="#e5355c" />
  </svg>
);
