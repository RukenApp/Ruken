import type { Month } from "./calendar.ts";
import { MOST_PEOPLE, type AskPart, type Share, type SplitProblem } from "./split.ts";

// Asking for new shares and answering: what a press can say, and what each person may be told. The rows are in `store/shares.ts`.

/** One line of the maker's form. No handle means the maker's own share. */
export interface WantedShare {
  handle: string | null;
  percent: number;
}
/**
 * `person`: someone can't be added. It never says who or why, so it tells nobody that they were blocked, or that an account is on
 * hold. `open`: the open ask isn't the one the asker knew of. `missing`: the asker makes no games.
 */
export type AskProblem = SplitProblem | "person" | "open" | "missing";

/** The asker can ask everyone again, or take the ask back. Everyone else says yes or no. */
const REPLIES = ["yes", "no", "again", "take_back"] as const;
export type ShareReply = (typeof REPLIES)[number];
export const isShareReply = (said: unknown): said is ShareReply => (REPLIES as readonly unknown[]).includes(said);
/** Where the ask is after a press. `over`: it had ended. `changed`: someone answered since the asker looked. Neither changes anything. */
export type ShareAskNow = "open" | "agreed" | "taken_back" | "over" | "changed" | "missing";

/**
 * The UTC day the live Privacy page first said `Who shares your studio's money`, as "2027-01-31". Null until it does, and that is the
 * one gate for asking, the public page and the line itself. Set it only with the owner's yes, in the commit that moves
 * `PRIVACY_CHANGED` to that day and `OWNER_READ` to the time of the yes. A test holds them together.
 */
export const SHARES_SINCE: string | null = null;
/** Whether a maker may ask to share their studio's money, and anyone may see who does. A preview is always open, because nobody real is there. */
export const sharesOpen = (root: { auth: { production: boolean } }, since: string | null = SHARES_SINCE) => !root.auth.production || since !== null;

/** A press for new shares or an answer, for one person. */
export const SHARE_CHANGES = { max: 20, windowMs: 60 * 60_000 };

/** A Ruken address as someone types it or copies it, as it is kept: `leo`, `@leo` or `ruken.io/@leo`. */
export const typedHandle = (typed: string) => typed.trim().toLowerCase().replace(/^(?:https?:\/\/)?ruken\.io\//, "").replace(/^@/, "").replace(/\/$/, "");

/** Someone in a split, as the others in it see them. No name: they left, or closed their account. Two with one name have their Ruken address after it. */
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
  /** Everyone agreed, and shares agreed later have taken the place of these. */
  replaced: boolean;
  from: Month;
  people: AskedSharer[];
}

/** Someone in a studio's shares: what they have this month and what they have from the next one on. */
export interface StudioSharer extends Sharer {
  next: number;
}
/** One line of the form for new shares, as it starts. No handle means the maker's own. */
export interface FormShare extends WantedShare {
  name: string;
  had: number;
}
/** Who shares one studio's money, as someone who does sees it. */
export interface StudioShares {
  people: StudioSharer[];
  /** The month in which what they have changes, when everyone has said yes to that. */
  from: Month | null;
  ask: { id: string; waitsFor: (string | null)[] } | null;
  /** The maker's newest ask is over and changed nothing. Nobody else is told. */
  ended: boolean;
}
/** The rows about shares on Money: the asks that name someone, the ones that wait for them first, and each studio they share. */
export interface SharesOnMoney {
  asks: { id: string; asker: string | null; answer: AskPart["answer"] }[];
  studios: (StudioShares & { id: string; name: string | null; yours: boolean; /** The address of its public page, where there is one. */ page: string | null })[];
}

/** A studio's shares as anyone may see them. No name: that person's page isn't open to the reader. Nothing here is an amount. */
export interface PublicSplit {
  studio: string;
  shares: { name: string | null; percent: number }[];
}

/** What a person is told of another's answer. Only the asker learns of a no. To the others that person hasn't said yes yet. */
export const heard = (answer: AskPart["answer"], mayKnow: boolean): AskedSharer["says"] => answer === "yes" || answer === "no" && mayKnow ? answer : "waiting";

const SAYS: readonly unknown[] = ["yes", "no", "waiting"] satisfies AskedSharer["says"][];
/** What the asker saw everyone say, in the order of the page. An ask can name everyone in the old shares and the new. */
export const isSeen = (seen: unknown): seen is AskedSharer["says"][] => Array.isArray(seen) && seen.length <= 2 * MOST_PEOPLE && seen.every(says => SAYS.includes(says));

/** The largest share first. Two that are equal keep one order. */
export const bySize = (a: Share, b: Share) => b.percent - a.percent || (a.userId < b.userId ? -1 : 1);
