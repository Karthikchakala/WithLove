import type { ReactNode } from "react";
import { GiftBox } from "./GiftBox";
import styles from "./notice.module.css";

/** A calm full page with one thing to say: landing, not found, something broke. */
export function Notice({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <main className={styles.page}>
      <GiftBox />
      <h1>{title}</h1>
      <p>{children}</p>
      {action}
    </main>
  );
}
