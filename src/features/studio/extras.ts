import { makeFormat } from "../../lib/words/format.ts";
import type { SellingWords } from "../../lib/words/selling/index.ts";

/** What a maker said about an extra. What they haven't said yet is null. `lastDay` is a day in Chicago, such as 2027-03-31. */
interface ExtraParts {
  kind: "keep" | "pass";
  name: string | null;
  says: string | null;
  priceCents: number | null;
  youGetCents: number | null;
  picture: string | null;
  lastDay: string | null;
}
type Working = "draft" | "waiting" | "sent_back";
/** An extra as its maker sees it: a new one, or one that was accepted, with the change beside it. */
export interface MyExtra extends ExtraParts {
  id: string;
  code: string | null;
  /** Once it was sent its game may use its code, so that can't change any more. */
  codeFixed: boolean;
  state: Working | "in_store" | "over" | "off";
  words: string;
  sold: number;
  change: (ExtraParts & { state: Working; words: string }) | null;
  /** Why a person at Ruken sent it, or the change, back. It stands until it is sent again. */
  why: string | null;
}

/** Why no player sees what a game sells now, as `store` in the words says it. */
export type Closed = "gameOff" | "ruken" | "notOpen" | null;

/** How a state shows: in `data-listing`, and as a pill. */
export const LOOKS = {
  draft: ["draft", "notFinished"],
  waiting: ["waiting", "waiting"],
  sent_back: ["sent-back", "sentBack"],
  in_store: ["live", "live"],
  over: ["season-over", "retired"],
  off: ["out", "retired"],
} as const;

/** What its maker is working on: the change beside an accepted extra, or a new one. */
export const workOn = (extra: MyExtra) =>
  extra.change ?? (["in_store", "over", "off"].includes(extra.state) ? null : extra);

/** The questions that have a screen each. The last one of a new extra, "Check it, then send", is the extra's own screen. */
export const STEPS = ["kind", "name", "says", "price"] as const;
export type Step = (typeof STEPS)[number];
export const QUESTIONS = STEPS.length + 1;
/** The first question that has no answer yet. The server looks again before it sends one. */
export function unanswered({ kind, lastDay, name, says, priceCents }: ExtraParts): Step | null {
  if (kind === "pass" && lastDay === null) return "kind";
  return name === null ? "name" : says === null ? "says" : priceCents === null ? "price" : null;
}

/** The days a season can end that are on a chip: the next of each, today too, the first to come first. */
export const lastDays = (today: string) =>
  ["01-31", "03-31", "06-30"]
    .map(day => [0, 1].map(on => `${Number(today.slice(0, 4)) + on}-${day}`).find(one => one >= today)!)
    .sort();

/** With the minus the money pages print. */
export const cash = (cents: number, language: string) =>
  makeFormat({ language, country: "US" }).price(cents, "USD").replace("-", "−");
/** A last day is a day already, so no time zone may move it. */
export const dayOf = (day: string, language: string) => makeFormat({ language, timeZone: "UTC" }).date(new Date(day));

/** Everything said about an extra, a row for each part. `picture` has an address. */
export function partsOf(parts: ExtraParts, w: SellingWords, language: string) {
  const { kind, name, says, priceCents, youGetCents, picture, lastDay } = parts,
    { rows, youGet } = w.extra;
  const price =
    priceCents !== null && youGetCents !== null
      ? `${cash(priceCents, language)} · ${youGet(cash(youGetCents, language))}`
      : null;
  return [
    { part: "kind", step: "kind", label: rows.kind, value: w.kinds[kind].name },
    ...(kind === "pass"
      ? [{ part: "lastDay", step: "kind", label: rows.lastDay, value: lastDay && dayOf(lastDay, language) } as const]
      : []),
    { part: "name", step: "name", label: rows.name, value: name },
    { part: "says", step: "says", label: rows.says, value: says },
    { part: "picture", step: "says", label: rows.picture, value: picture },
    { part: "priceCents", step: "price", label: rows.price, value: price },
  ] as const satisfies readonly { part: keyof ExtraParts; step: Step; label: string; value: string | null }[];
}

/** How many people bought it and, once their money is counted, what that made its maker. */
export const soldLine = (sold: number, yours: number | undefined, { store }: SellingWords, language: string) =>
  !sold
    ? store.fresh
    : store.sold(makeFormat({ language }).number(sold), sold) +
      (yours === undefined ? "" : " · " + store.yours(cash(yours, language)));

/** One row of the Store room: what it is, until when, and how many people bought it, or which question comes next. */
export function rowOf(extra: MyExtra, w: SellingWords, language: string, yours?: number) {
  const { kind, lastDay, name, priceCents, state, sold } = extra,
    { store } = w,
    next = unanswered(extra);
  return {
    title: name ?? store.unnamed,
    price: priceCents === null ? undefined : cash(priceCents, language),
    line: [
      w.kinds[kind].name,
      lastDay && store.until(dayOf(lastDay, language)),
      state === "draft" ? w.goOn(next ? STEPS.indexOf(next) + 1 : QUESTIONS) : soldLine(sold, yours, w, language),
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

/** For the tile on a game's home: how many players can buy, and how many wait for a check, with a change to one that is out. */
export const tally = (extras: Pick<MyExtra, "state" | "change">[]) => ({
  selling: extras.filter(({ state }) => state === "in_store").length,
  waiting: extras.filter(({ state, change }) => state === "waiting" || change?.state === "waiting").length,
});
