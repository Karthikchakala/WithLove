"use client";

import { LogoMark, Wordmark } from "@/components/Brand";
import { ThemeButton } from "@/components/ThemeButton";
import styles from "./gift.module.css";

/** The last thing on every page: who it was made for, if it says, and a way to see it all again. */
export function Closing({ name, from }: { name: string | null; from: string | null }) {
  return (
    <footer className={styles.closing}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z" />
      </svg>
      <p>{name ? `Made for ${name}` : "Made with love"}{from && ` by ${from}`}</p>
      <button className={styles.again} onClick={() => { window.scrollTo(0, 0); location.reload(); }}>Open it again</button>
      <div className={styles.brand}><LogoMark size={26} /><Wordmark /></div>
      <div><ThemeButton /></div>
    </footer>
  );
}
