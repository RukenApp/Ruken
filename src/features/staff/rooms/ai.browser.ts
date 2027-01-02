import type { Own } from "../../actions/actions.browser.ts";
import type { StaffWords } from "../../../lib/words/staff/index.ts";
import type { Shut } from "../../looks/looks.browser.ts";
import type { Stopped } from "../../record/record.browser.ts";
import type { AiView } from "../finding.ts";
import type { LimitAsk } from "./asks.browser.ts";

export type { AiView } from "../finding.ts";

/** One of the week's five calls: what it was about as that is now, what the AI said, and whether a person agreed. */
export interface Spot {
  id: string;
  at: string;
  agreed: boolean | null;
  /** Why it isn't this person's to check, or null when it is. */
  own: Own;
  /** Null when what it was about is gone. */
  thing: {
    kind: keyof StaffWords["queue"]["kinds"];
    name: string;
    words: string;
    changed: boolean;
    href: string | null;
  } | null;
  /** The words for what it would do: with a game sent in, or with anything else. */
  would: "does" | "game";
  said: Extract<AiView, { verdict: unknown }>;
}
/** Who answers for the AI now. `practice` is the preview's made-up answers, and `stopped` is one that stopped itself. */
export type Answers = "resting" | "practice" | "working" | "stopped";
export interface OurAiView {
  spots: Spot[];
  /** Everything else in the room, for the Owner and a Lead. */
  rest: {
    /** The limit can be changed by the person looking. */
    owner: boolean;
    /** What a Lead asked the Owner for. The Owner has it in their own room. */
    asks: LimitAsk[];
    now: number;
    /** In cents. `held` is set aside for calls that aren't over. */
    limit: number;
    spent: number;
    held: number;
    /** `today`: today's share of the limit is used up. */
    state: "none" | "reached" | "today" | "close" | "fine";
    /** What stopped itself and waits for the Owner. */
    stopped: Stopped[];
    checked: number;
    disagreed: number;
    answers: { decisions: Answers; writer: Answers };
    /** The translation of games' pages for readers, and what it cost this month in cents. A page costs less than one. */
    pages: { answers: Answers; cents: number };
    /** New pictures are checked. Without a service they show at once. */
    pictures: boolean;
    /**
     * The checks of new posts: today's looks in full and by the free checker, the posts nothing looked at, and how often staff agreed with
     * it. `shut` is why nothing looks at any, or null. `out`: the full check has used up its share of the month, and the rest hasn't.
     * `hides` is whether it may hide a clearly bad one by itself, and `stopped` that it stopped that itself. `hid` is how many it hid in
     * the last 30 days, and `back` how many of those staff put back.
     */
    looks: {
      on: boolean;
      shut: Shut | null;
      out: boolean;
      paid: number;
      free: number;
      missed: number;
      agreed: number;
      of: number;
      hides: "on" | "off" | "stopped";
      hid: number;
      back: number;
    };
  } | null;
}

/** The most a month's limit can be: a million dollars. */
export const MOST_CENTS = 100_000_000;
/** The most a payout can be, and so a cash-out and what is kept back: a little over 21 million dollars, as the database has 31 bits for its cents. */
export const MOST_PAYOUT_CENTS = 2 ** 31 - 1;
/** The amount somebody typed, like 50 or $1,200.50, in cents. Null when it is no amount, or more than `most`. */
export function centsIn(typed: string, most = MOST_CENTS): number | null {
  const [, whole, part = ""] = /^\$?\s?(\d{1,3}(?:,\d{3})+|\d{1,8})(?:\.(\d{1,2}))?$/.exec(typed.trim()) ?? [];
  if (!whole) return null;
  const cents = Number(whole.replaceAll(",", "")) * 100 + Number(part.padEnd(2, "0"));
  return cents <= most ? cents : null;
}
