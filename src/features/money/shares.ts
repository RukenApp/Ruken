import type { Month } from "./calendar.ts";
import type { AskPart, Share, SplitProblem } from "./split.ts";

// Asking for new shares and answering: what a press can say, and what each person may be told. The rows are in `store/shares.ts`.

/** One line of the maker's form. No handle means the maker's own share. */
export interface WantedShare {
  handle: string | null;
  percent: number;
}
/**
 * `person`: someone can't be added. It never says who or why, so it tells nobody that they were blocked, or that an account is on
 * hold. `open`: an ask is waiting already. `missing`: the asker makes no games.
 */
export type AskProblem = SplitProblem | "person" | "open" | "missing";

/** The asker can ask everyone again, or take the ask back. Everyone else says yes or no. */
const REPLIES = ["yes", "no", "again", "take_back"] as const;
export type ShareReply = (typeof REPLIES)[number];
export const isShareReply = (said: unknown): said is ShareReply => (REPLIES as readonly unknown[]).includes(said);
/** Where the ask is after a press. `over`: it had ended, so the press changed nothing. */
export type ShareAskNow = "open" | "agreed" | "taken_back" | "over" | "missing";

/** A press for new shares or an answer, for one person. */
export const SHARE_CHANGES = { max: 20, windowMs: 60 * 60_000 };

/** A Ruken address as someone types it, as it is kept. */
export const typedHandle = (typed: string) => typed.trim().toLowerCase().replace(/^@/, "");

/** Someone in a split, as the others in it see them. No name: they left, or closed their account. */
export interface Sharer {
  name: string | null;
  you: boolean;
  percent: number;
}
/** Someone an ask touches. */
export interface AskedSharer extends Sharer {
  asker: boolean;
  had: number;
  says: "yes" | "no" | "waiting";
}
/** One ask, as someone in it sees it. The new shares count from `from`, or would if the last yes came now. */
export interface ShareAskView {
  id: string;
  state: "open" | "agreed" | "taken_back";
  asker: string | null;
  yours: boolean;
  from: Month;
  people: AskedSharer[];
}

/** What a person is told of another's answer. Only the asker learns of a no. To the others that person hasn't said yes yet. */
export const heard = (answer: AskPart["answer"], mayKnow: boolean): AskedSharer["says"] => answer === "yes" || answer === "no" && mayKnow ? answer : "waiting";

/** The largest share first. Two that are equal keep one order. */
export const bySize = (a: Share, b: Share) => b.percent - a.percent || (a.userId < b.userId ? -1 : 1);
