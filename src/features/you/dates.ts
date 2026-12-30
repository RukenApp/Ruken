import type { YouWords } from "../../lib/words/you/index.ts";

export function releaseTime(date: Date, locale: string, timeZone: string) {
  const options = { hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone } as const;
  const full = new Intl.DateTimeFormat(locale, options);
  const minute = full.formatToParts(date).find(part => part.type === "minute")?.value;
  return minute === new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(0)
    ? new Intl.DateTimeFormat(locale, { ...options, minute: undefined }).format(date)
    : full.format(date);
}

/** The day something was bought. The year is said only when it isn't this one. */
export function boughtDay(date: Date, now: Date, locale: string, timeZone: string) {
  const year = (at: Date) => new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(at);
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: "numeric",
    month: "long",
    year: year(date) === year(now) ? undefined : "numeric",
  }).format(date);
}

export function playedDay(date: Date, now: Date, locale: string, timeZone: string, w: YouWords) {
  const calendar = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" });
  function midnight(value: Date) {
    const parts = Object.fromEntries(calendar.formatToParts(value).map(part => [part.type, Number(part.value)]));
    return Date.UTC(parts.year!, parts.month! - 1, parts.day!);
  }
  const days = (midnight(now) - midnight(date)) / 86_400_000;
  if (days <= 1) return days < 1 ? w.today : w.yesterday;
  if (days < 7) return w.daysAgo(days);
  if (days < 28) return w.weeksAgo(Math.floor(days / 7));
  return w.inMonth(
    new Intl.DateTimeFormat(locale, { timeZone, month: "long", year: days >= 365 ? "numeric" : undefined }).format(
      date,
    ),
  );
}
