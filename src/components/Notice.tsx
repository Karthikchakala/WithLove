import type { ReactNode } from "react";
import { LogoMark, Wordmark } from "./Brand";
import { GiftBox } from "./GiftBox";
import styles from "./notice.module.css";

/** A calm full page with one thing to say: landing, not found, something broke. */
export function Notice({ title, children, action, art = <GiftBox /> }: { title: string; art?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <main className={styles.page}>
      {art}
      <h1>{title}</h1>
      <p>{children}</p>
      {action}
      <div className={styles.brand}><LogoMark size={28} /><Wordmark /></div>
    </main>
  );
}
