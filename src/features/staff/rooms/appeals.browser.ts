import type { LookKind } from "../../actions/actions.browser.ts";

export { default as Appeals } from "../Appeals.svelte";

/** The longest why of a second look. It goes in the record. */
export const LOOK_WHY_LONGEST = 500;
/** Where the asks to look again are. Reports and Safety link here. */
export const LOOK_AGAIN = "/staff/reports/look-again";

/** One ask to look again. */
export interface LookRow {
  id: string;
  kind: LookKind;
  /** Who asks. They own what was decided. */
  who: { id: string; name: string | null };
  /** Their page's address, for an ask about the page. */
  handle: string | null;
  clip?: string;
  sentBack?: { video: string; caption: string | null };
  says: string;
  at: string;
  /** The reason the first call gave, as its code, and what staff wrote then. A game has the words its maker was told. */
  reason: string;
  note: string | null;
  /** The words of a post, a link's name and address, a game's name, or when a suspension ends or a strike's ended. Null when nothing is left to show. */
  shown: string | null;
  /** The page or the game was already off when we took it down, so a changed call doesn't put it up. */
  wasOff?: boolean;
  /** A suspension that came from a strike, which goes too when the call is changed. */
  strike?: boolean;
  /** Nobody is named when the review job made it. */
  first: { names: (string | null)[]; at: string };
  /** `alone` may answer although they made the first call, because nobody else could. `first` leaves it to someone else. */
  seat: "second" | "alone" | "first";
}
/** The asks a room links to. `others` are the ones that wait for someone else, as this person made the first call. */
export interface LooksWaiting {
  n: number;
  others: number;
}
export interface LookView {
  now: number;
  rows: LookRow[];
}
