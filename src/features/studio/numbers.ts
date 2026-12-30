import type { NumbersWords } from "../../lib/words/numbers/index.ts";
import { percentOf } from "../../lib/words/together.ts";
import type { Deeper, Group } from "../games/games.browser.ts";

/** A number, or that it is too small to say. */
export type Figure = number | string;
export const METRICS = ["peoplePlayed", "newPlayers", "cameBack", "timePerPlayerMs", "newWishlists"] as const;
export type Metric = (typeof METRICS)[number];
export type Period = "7d" | "28d" | "12m" | "all";
interface Day {
  day: string;
  people: Figure;
}
export type Figures = { period: Period; showsPlayerCount: boolean } & (
  | { state: "empty" }
  | ({
      state: "ready";
      change: Record<Metric, number | null>;
      retention: Record<"nextDay" | "afterWeek" | "afterMonth", Figure>;
      daily: Day[];
      /** Of the games like this one, how many players in 100 come back the next day. */
      alike?: number | null;
      /** Null where Ruken keeps none of it. */
      deeper?: Deeper | null;
    } & Record<Metric, Figure>)
);

/** An achievement by its name, or that fewer than 10 people earned it. */
export type Award = { name: string; percent: number | null } | string | null;
export type ReportedRow = { id: string; name: string; stopped: boolean; people: Figure };
/** What the game itself reported, null while Ruken keeps none of it, or "failed" when it couldn't be read. */
export type Reported = {
  most: Award;
  rarest: Award;
  stats: (ReportedRow & { lowerIsBetter: boolean; middle: number | null })[];
  events: (ReportedRow & { times: number | null })[];
};
/** What its extras made this person, null while nobody can be paid and for someone with no share, or "failed" when it couldn't be read. */
export type Earned = { cents: number; change: number | null } | "failed" | null;
/** What made that money, the same as `Earned` in when there is none of it to say. */
export type Made =
  { extras: { id: string; name: string; cents: number; sold: number }[]; pool: number | null } | "failed" | null;
/** Its reviews, null for a game that has none, or "failed" when they couldn't be read. */
export type Scored =
  { score: number | null; before: number | null; fresh: number | null; all: number } | "failed" | null;

/** The Money card's rows, the most first. The pool has no number sold. */
export function moneyRows(made: Exclude<Made, "failed" | null>, w: NumbersWords) {
  const rows: { id: string; name: string; cents: number; sold: number | null }[] = [...made.extras];
  if (made.pool !== null) rows.push({ id: "pool", name: w.money.pool, cents: made.pool, sold: null });
  return rows.sort((a, b) => b.cents - a.cents);
}

const DAY_MS = 86_400_000;
/** The days as columns. One that nobody played on isn't in the list, and still takes its place in the chart. */
export function chartOf(daily: readonly Day[]) {
  if (!daily.length) return null;
  const said = new Map(daily.map(({ day, people }) => [day, people])),
    days: Day[] = [];
  for (let at = Date.parse(daily[0]!.day), last = Date.parse(daily.at(-1)!.day); at <= last; at += DAY_MS) {
    const day = new Date(at).toISOString().slice(0, 10);
    days.push({ day, people: said.get(day) ?? 0 });
  }
  let best: { day: string; people: number } | null = null;
  for (const { day, people } of days)
    if (typeof people === "number" && people > (best?.people ?? 0)) best = { day, people };
  return { days, best, most: best?.people ?? 1 };
}

/** The deeper cards in the words that the page and the spreadsheet both say. */
export function deeperRows(deeper: Deeper, w: NumbersWords, locale: string) {
  const { feed, clips } = deeper,
    percent = (n: number) => percentOf(n, locale);
  const country = new Intl.DisplayNames(locale, { type: "region" });
  const named = (groups: Group[], names: Record<string, string>) =>
    groups.map(({ key, share }) => ({ key: names[key] ?? key, share }));
  return {
    since: deeper.since,
    feed: [
      { label: w.feed.shown, value: feed.shown },
      { label: w.feed.watched, value: feed.watched },
      {
        label: w.feed.played,
        value: feed.played,
        hint: feed.ofWatched === null ? null : w.feed.ofWatched(percent(feed.ofWatched)),
      },
      {
        label: w.feed.stayed,
        value: feed.stayed,
        hint: feed.ofPlayed === null ? null : w.feed.ofPlayed(percent(feed.ofPlayed)),
      },
    ] as { label: string; value: Figure; hint?: string | null }[],
    most: Math.max(
      1,
      ...[feed.shown, feed.watched, feed.played, feed.stayed].map(value => (typeof value === "number" ? value : 0)),
    ),
    clips: clips.map(({ shape, n, shown, tapped, poster, best }) => ({
      name: w.clips[shape](n),
      poster,
      wide: shape === "wide",
      best,
      shown,
      tapped,
      line:
        typeof shown === "string"
          ? w.clips.shownFew
          : w.clips.shown(shown.toLocaleString(locale), shown) +
            " · " +
            (tapped === null ? w.clips.tappedFew : w.clips.tapped(percent(tapped))),
    })),
    sources: named(deeper.sources, w.sources),
    devices: named(deeper.devices, w.devices),
    places: deeper.places.map(({ key, share }) => ({
      key: key === "other" ? w.places.other : (country.of(key) ?? key),
      share,
    })),
  };
}
