/** Calendar dates are plain "YYYY-MM-DD" strings in India time, so no time zone can shift a birthday. */
export const TIME_ZONE = "Asia/Kolkata";

const pad = (n: number) => String(n).padStart(2, "0");
export const lastDayOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** 29 February becomes 28 February in ordinary years. */
export function dateIn(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(Math.min(day, lastDayOf(year, month)))}`;
}

/** The next time a yearly date comes round, counting today. */
export function nextOccurrence(month: number, day: number, from: string): string {
  const year = Number(from.slice(0, 4));
  const thisYear = dateIn(year, month, day);
  return thisYear >= from ? thisYear : dateIn(year + 1, month, day);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Midnight in India at the start of a date. */
export const startOfDay = (date: string) => new Date(`${date}T00:00:00+05:30`);

export function formatDate(date: string, withYear = true): string {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear && { year: "numeric" }),
    timeZone: "UTC",
  });
}

/** The last minute a link works. Midnight reads as "27 Dec 2026, 11:59 pm", so it's clear which day that is. */
export const formatClosing = (closesAt: number) =>
  new Date(closesAt - 60_000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: TIME_ZONE });

export function fromNow(date: string, from: string): string {
  const days = daysBetween(from, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}
