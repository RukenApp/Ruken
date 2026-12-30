// What the store draws, in the person's own words. The server writes them, so the game page doesn't load the store's words.
// It is apart from shop.ts because the pieces take their types from here, and what they import may not reach the database.
import { makeFormat } from "../../lib/words/format.ts";
import type { StoreWords } from "../../lib/words/store/index.ts";

/** An extra as it is read. `lastDay` is a day in Chicago, such as 2026-12-14. */
export interface Extra {
  id: string;
  code: string;
  kind: "keep" | "pass";
  name: string;
  says: string;
  priceCents: number;
  pictureKey: string | null;
  version: number;
  lastDay: string | null;
  offAt: string | null;
  owned: boolean;
  /** The language its name and words are in, when its maker added this person's. English says nothing. */
  in?: string;
  /** This person started a payment for it that nobody has an answer to yet, for this version at this price. */
  paying: { version: number; priceCents: number } | null;
  /** When this person last pressed Pay for this version, if they haven't got it and nothing is being taken. */
  pressedAt: string | null;
}

export type BuyStep = "card" | "sign-in" | "join" | "age-check" | "none";
/** `over` is a season that has ended. `pressed` is a press of Pay so fresh that its payment may still be about to start. */
type StoreRow = Omit<Extra, "pictureKey" | "offAt" | "pressedAt"> & {
  picture: string | null;
  over: boolean;
  pressed: boolean;
};
export interface Store {
  /** `paused` is buying off everywhere, and `store-off` is this game's store. */
  state: "open" | "paused" | "store-off";
  step: BuyStep;
  rows: StoreRow[];
}

/** A row in the person's words. `action` is on the button, or stands where the button would be. */
export interface ShownRow extends StoreRow {
  state: "buy" | "owned" | "season-over" | "price-only";
  kicker?: string;
  note?: string;
  action?: string;
  /** What it costs, as the person's language writes it. */
  price: string;
}

function shownRow(row: StoreRow, step: BuyStep, w: StoreWords, language: string): ShownRow {
  // The last day is a day already, so no time zone may move it.
  const format = makeFormat({ language, timeZone: "UTC" }),
    price = format.price((row.paying ?? row).priceCents, "USD");
  // A payment that was started can be finished, whatever has changed since. While buying is off its card says that it isn't known.
  const state = row.owned
    ? "owned"
    : row.paying
      ? "buy"
      : row.over
        ? "season-over"
        : step === "none"
          ? "price-only"
          : "buy";
  const actions = {
    owned: w.owned,
    "season-over": undefined,
    "price-only": price,
    buy: row.kind === "pass" ? w.buyPass(row.name, price) : w.buy(price),
  };
  return {
    ...row,
    state,
    price,
    action: actions[state],
    kicker: row.kind === "pass" ? w.pass : undefined,
    note: row.over ? w.over : row.lastDay ? w.until(format.date(new Date(row.lastDay))) : undefined,
  };
}

/** What the tile and the store page draw: the season pass that leads, everything else, and the words around them. */
export interface StoreView {
  state: "ready" | "none" | "paused" | "store-off" | "failed";
  /** What Buy does for this person. */
  step: BuyStep;
  title: string;
  heading?: string;
  line?: string;
  pass?: ShownRow;
  /** Said under a pass that can be bought. */
  once?: string;
  /** On the tile it opens the store. On the page it is the heading of the extras. */
  more?: string;
  extras: ShownRow[];
  last?: string;
}

function view({ state, step, rows }: Store, maker: string, w: StoreWords, language: string) {
  const shown = rows.map(row => shownRow(row, step, w, language)),
    passes = shown.filter(row => row.kind === "pass");
  // A season still on sale goes before one that is over, and of those the last to end.
  const pass =
    passes.find(row => !row.over) ?? passes.sort((a, b) => (b.lastDay ?? "").localeCompare(a.lastDay ?? ""))[0];
  const place = { title: w.title, step, pass, extras: shown.filter(row => row !== pass) };
  if (!rows.length && state !== "store-off")
    return { ...place, state: "none" as const, heading: w.tile.none, line: w.tile.noneLine(maker) };
  return state === "open" ? { ...place, state: "ready" as const } : { ...place, state, heading: w.paused };
}

/** Null when there is nothing in it for this person: the game page leaves the store out (owner, 2026-12-23). */
export function tileOf(store: Store, maker: string, w: StoreWords, language: string): StoreView | null {
  const all = view(store, maker, w, language),
    count = store.rows.length;
  if (!count) return null;
  return {
    line: w.tile.from(maker),
    ...all,
    extras: all.extras.filter(row => !row.over).slice(0, 3),
    more: w.tile.all(count),
  };
}

export function pageOf(store: Store, maker: string, w: StoreWords, language: string): StoreView {
  const all = view(store, maker, w, language);
  return {
    ...all,
    once: all.pass?.state === "buy" ? w.page.once : undefined,
    more: all.pass && all.extras.length ? w.page.more : undefined,
    last: store.rows.length ? w.page.noRefunds : undefined,
  };
}

export const failedStore = ({ title, page }: StoreWords): StoreView => ({
  state: "failed",
  step: "none",
  title,
  heading: page.failed,
  line: page.failedLine,
  extras: [],
});
