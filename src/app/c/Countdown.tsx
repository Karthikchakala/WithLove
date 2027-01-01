"use client";

import { useEffect, useState } from "react";
import { Backdrop } from "@/components/Backdrop";
import { GiftBox } from "@/components/GiftBox";
import { clockError } from "./clock";
import styles from "./countdown.module.css";

/** Shown when a link is opened before its date. */
export function Countdown({ name, opensAt, serverNow }: { name: string | null; opensAt: number; serverNow: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const fast = clockError(serverNow);
    const tick = () => {
      const remaining = Math.max(0, opensAt - (Date.now() - fast));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        // A moment's grace, in case this phone's clock runs slightly fast.
        setTimeout(() => location.reload(), 3000);
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [opensAt, serverNow]);

  const date = new Date(opensAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const seconds = Math.floor((left ?? 0) / 1000);
  const parts = [
    ["days", Math.floor(seconds / 86_400)],
    ["hours", Math.floor(seconds / 3600) % 24],
    ["minutes", Math.floor(seconds / 60) % 60],
    ["seconds", seconds % 60],
  ] as const;
  return (
    <main className={styles.page}>
      <Backdrop />
      <GiftBox excited />
      <h1>Not yet{name && `, ${name}`}</h1>
      <p>Something is waiting for you. It opens on {date}.</p>
      <dl className={styles.clock} style={{ visibility: left === null ? "hidden" : "visible" }}>
        {parts.map(([label, value]) => (
          <div key={label}>
            <dd>{String(value).padStart(2, "0")}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
    </main>
  );
}
