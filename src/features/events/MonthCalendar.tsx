import Link from "next/link";
import { KindIcon } from "@/components/ui";
import { fromNow } from "@/lib/dates";
import { monthDays, moveMonth, type CalendarItem } from "./calendar";
import styles from "./calendar.module.css";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const words = (date: string, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
const rowId = (date: string) => `day-${date}`;

/** A month at a glance. Marked days jump to their row in the list beside it, which works without any script. */
export function MonthCalendar({ month, items, today }: { month: string; items: CalendarItem[]; today: string }) {
  const { blanks, dates } = monthDays(month);
  const byDate = Map.groupBy(items, (item) => item.date);
  const name = words(`${month}-01`, { month: "long", year: "numeric" });
  const turn = (by: number) => `/admin?month=${moveMonth(month, by)}`;
  return (
    <section className={styles.calendar} aria-labelledby="calendar-title">
      <div className={styles.month}>
        <div className={styles.bar}>
          <h2 id="calendar-title" aria-live="polite">{name}</h2>
          {month !== today.slice(0, 7) && <Link href="/admin" scroll={false} className="btn-text">This month</Link>}
          <Link href={turn(-1)} scroll={false} className={styles.turn} aria-label="Previous month"><Chevron d="M15 5l-7 7 7 7" /></Link>
          <Link href={turn(1)} scroll={false} className={styles.turn} aria-label="Next month"><Chevron d="M9 5l7 7-7 7" /></Link>
        </div>
        <table>
          <thead><tr>{WEEKDAYS.map((day) => <th key={day} scope="col" abbr={day}>{day.slice(0, 3)}</th>)}</tr></thead>
          <tbody>
            {Array.from({ length: Math.ceil((blanks + dates.length) / 7) }, (_, week) => (
              <tr key={week}>
                {WEEKDAYS.map((day, i) => {
                  const date = dates[week * 7 + i - blanks];
                  if (!date) return <td key={day} />;
                  const found = byDate.get(date);
                  const number = Number(date.slice(8));
                  return (
                    <td key={day} aria-current={date === today ? "date" : undefined}>
                      {found ? (
                        <a href={`#${rowId(date)}`} aria-label={`${words(date, { day: "numeric", month: "long" })}: ${found.map((f) => f.title).join(", ")}`} title={found.map((f) => f.title).join(", ")}>
                          <span>{number}</span>
                          <i aria-hidden>{[...new Set(found.map((f) => f.kind))].slice(0, 3).map((kind) => <b key={kind} data-kind={kind} />)}</i>
                        </a>
                      ) : <span>{number}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {items.length === 0 ? <p className="self-center py-3 text-muted">Nothing in {name}.</p> : (
        <ul className={styles.list}>
          {[...byDate].map(([date, list]) => (
            <li key={date} id={rowId(date)}>
              <span className={styles.when}>
                <b>{Number(date.slice(8))} {words(date, { month: "short" })}</b>
                {date >= today ? fromNow(date, today) : words(date, { weekday: "short" })}
              </span>
              <span className="min-w-0 flex-1">
                {list.map((item) => {
                  const inside = (
                    <>
                      <KindIcon kind={item.kind} />
                      <span className="min-w-0">
                        <span className="block font-bold break-words">{item.title}</span>
                        <span className="line-clamp-2 text-sm text-muted">{item.detail || (item.href ? "Choose who gets a wish" : "Festival")}</span>
                      </span>
                    </>
                  );
                  return item.href
                    ? <Link key={item.key} href={item.href} className={`row ${styles.item}`}>{inside}</Link>
                    : <span key={item.key} className={styles.item}>{inside}</span>;
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const Chevron = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
