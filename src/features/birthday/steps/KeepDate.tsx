import type { BirthdayCard } from "../card";
import { HEART } from "./parts";
import styles from "./cards.module.css";

/** A desk calendar open at the right month, with a heart round the day. */
export function KeepDate({ keep: { title, year, month, day } }: { keep: BirthdayCard["keep"] }) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // 29 February in an ordinary year is kept on the 28th, the same day the page opens.
  const kept = Math.min(day, days);
  const date = new Date(Date.UTC(year, month - 1, kept));
  const say = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
  return (
    <div className={styles.step}>
      <div className={styles.calendar} aria-hidden>
        <i /><i />
        <div>
          <b>{say({ month: "long" })} <small>{year}</small></b>
          <ol>
            {["M", "T", "W", "T", "F", "S", "S"].map((name, i) => <li key={name + i} className={styles.weekday}>{name}</li>)}
            {Array.from({ length: days }, (_, i) => (
              <li key={i} style={i === 0 ? { gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1 } : undefined} className={i + 1 === kept ? styles.kept : undefined}>
                {i + 1 === kept && <svg viewBox="0 0 24 24"><path d={HEART} /></svg>}<span>{i + 1}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <section className={styles.card}>
        <p className={styles.over}>Mark the calendar</p>
        <h2>A date to keep</h2>
        <p className={styles.what}>{title}</p>
        <p>{say({ weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
      </section>
    </div>
  );
}
