import { pickMakerWords } from "./maker/index.ts";
import { shortCount } from "./short.ts";

// Dates, times, numbers and prices in the person's language and country, and a game's release time in Central
// Time (owner 2026-12-05 16:47 UTC: a release has a time of day in Central Time, shown to makers and players).
// Everything comes from Intl, so a new language needs no code here. `now` is injected so tests hold the clock.

/** Where the person is: their words' language (`en`), their country (`US`) and, when known, their time zone. */
export interface Place {
  language: string;
  country?: string;
  timeZone?: string;
}

export interface Release {
  /** True when the release falls on today's date in Central Time. */
  today: boolean;
  /** The release's date in Central Time, written the person's way: "January 30". */
  day: string;
  /** The release's time of day in Central Time. */
  time: string;
}

const CENTRAL = "America/Chicago";

/** The Intl tag for a place, falling back to US English when the pair is not a real tag. */
export function localeOf(place: Place): string {
  try {
    // `pt-BR` says its country already.
    const tag =
      place.country && !new Intl.Locale(place.language).region ? `${place.language}-${place.country}` : place.language;
    return Intl.getCanonicalLocales(tag)[0] ?? "en-US";
  } catch {
    return "en-US";
  }
}

export function makeFormat(place: Place, now: () => Date = () => new Date()) {
  const locale = localeOf(place);
  const zone = place.timeZone;
  const centralDay = (at: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: CENTRAL, year: "numeric", month: "2-digit", day: "2-digit" }).format(
      at,
    );

  return {
    /** A date, by default today: "December 12, 2026". */
    date: (at: Date = now()) => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: zone }).format(at),
    /** A time of day, by default now: "1:50 PM". */
    time: (at: Date = now()) => new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: zone }).format(at),
    short: shortCount(locale),
    /** A count: "1,240". */
    number: (value: number) => new Intl.NumberFormat(locale).format(value),
    /** A price from its smallest units (cents) and its currency: 499, "USD" makes "$4.99". */
    price: (minor: number, currency: string) => {
      const digits =
        new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
      return new Intl.NumberFormat(locale, { style: "currency", currency }).format(minor / 10 ** digits);
    },
    /** A release, in Central Time whoever reads it, and whether it is today there. */
    release: (at: Date): Release => {
      const { hour12 } = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions();
      const time = new Intl.DateTimeFormat(locale, {
        timeZone: CENTRAL,
        hour: "numeric",
        minute: hour12 && at.getUTCMinutes() === 0 ? undefined : "2-digit",
      }).format(at);
      return {
        today: centralDay(at) === centralDay(now()),
        day: new Intl.DateTimeFormat(locale, { timeZone: CENTRAL, month: "long", day: "numeric" }).format(at),
        time: time + " " + pickMakerWords(place.language).questions.central,
      };
    },
  };
}

export type Format = ReturnType<typeof makeFormat>;
