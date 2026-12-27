"use client";

import { useRef, useState, type CSSProperties } from "react";
import styles from "./gift.module.css";

export type GiftPhoto = { src: string; width: number; height: number };

/** Every photo uncropped and in the owner's order. Tapping one opens it full screen, where they can swipe. */
export function Gallery({ id, title = "Your photos", photos }: { id: string; title?: string; photos: GiftPhoto[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);

  const goTo = (index: number, behavior: ScrollBehavior) =>
    strip.current?.scrollTo({ left: index * strip.current.clientWidth, behavior });
  const show = (index: number) => {
    dialog.current?.showModal();
    setOpen(true);
    setCurrent(index);
    // The strip has no width until the dialog has been laid out.
    requestAnimationFrame(() => goTo(index, "instant"));
  };
  const step = (by: number) => goTo(Math.min(photos.length - 1, Math.max(0, current + by)), "smooth");
  const label = (i: number) => `Photo ${i + 1} of ${photos.length}`;

  return (
    <section id={id} className={styles.gallery}>
      <h2>{title}</h2>
      <ul>
        {photos.map((photo, i) => (
          <li key={photo.src} style={{ "--ratio": photo.width / photo.height } as CSSProperties}>
            <button onClick={() => show(i)} aria-label={`Open ${label(i).toLowerCase()}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt="" width={photo.width} height={photo.height} loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className={styles.viewer}
        aria-label="Photos"
        onClose={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            step(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        {isOpen && (
          <>
            <div
              ref={strip}
              className={styles.strip}
              // Tapping beside a photo closes it, as people expect from their phone's own gallery.
              onClick={(e) => e.target instanceof HTMLImageElement || dialog.current?.close()}
              onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {photos.map((photo, i) => (
                <div key={photo.src}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt={label(i)} width={photo.width} height={photo.height} loading="lazy" decoding="async" />
                </div>
              ))}
            </div>
            <div className={styles.controls}>
              <button onClick={() => step(-1)} disabled={current === 0} aria-label="Previous photo">
                <Arrow d="M15 5l-7 7 7 7" />
              </button>
              <span aria-live="polite">{label(current)}</span>
              <button onClick={() => step(1)} disabled={current === photos.length - 1} aria-label="Next photo">
                <Arrow d="M9 5l7 7-7 7" />
              </button>
              <button onClick={() => dialog.current?.close()} autoFocus>
                Close
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}

export const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
