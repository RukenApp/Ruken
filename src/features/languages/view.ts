import type { OwnerAsk } from "../games/games.browser.ts";
import type { MyLine } from "./lines.ts";

/** A language of a maker's game, as Studio and the terminal show it. */
export interface MyLanguage {
  id: string;
  code: string;
  /** What it calls itself. */
  name: string;
  /** Whether players read it now. */
  live: boolean;
  /** Where its maker's work on it stands. `live` is when there is none. */
  state: "draft" | "waiting" | "sent_back" | "live";
  /** Our AI is writing the lines that have no words yet. */
  translating: boolean;
  aiFailed: boolean;
  lines: MyLine[];
  /** The version that is shown, for sending that very one. */
  seen: string | null;
  ask: Pick<OwnerAsk, "by" | "back"> | null;
}

/** How many lines its maker still has to look at, and how many of those have no words at all. */
export const leftIn = ({ lines }: Pick<MyLanguage, "lines">) => {
  const left = lines.filter(({ seen, to }) => !seen || to === null);
  return { left: left.length, blank: left.filter(({ to }) => to === null).length, all: lines.length };
};

/** For the tile on a game's home: how many languages players can read, and how many there are, with English in both. */
export const languageTally = (rows: readonly Pick<MyLanguage, "live">[]) => ({
  on: rows.filter(({ live }) => live).length + 1,
  all: rows.length + 1,
});
