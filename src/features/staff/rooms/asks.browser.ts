import type { StrikeReason } from "../../accounts/accounts.browser.ts";

/** The kinds of ask someone can answer. Each has its line in `KINDS` in asks.ts, and its words under the name here. */
export const ASK_WORDS = { ban: "for_good" } as const;
export type AskKind = keyof typeof ASK_WORDS;
/** The longest why of an ask, and of a no to one. Both go in the record. */
export const ASK_WHY_LONGEST = 500;

/**
 * What someone can do with an ask. `second` answers it. `alone` answers it although it is their own ask or their own first
 * call, because nobody else could. The rest say who else has to: it is their `own` ask, they made the `first` call, or their
 * `job` can't answer this kind.
 */
export type AskSeat = "second" | "alone" | "own" | "first" | "job";
/** An ask that waits for a second yes. `mine` can be taken back. */
export interface AskRow {
  id: string; kind: AskKind; about: { id: string; name: string | null }; by: string | null; mine: boolean;
  why: string; reason: StrikeReason; at: string; seat: AskSeat;
}
