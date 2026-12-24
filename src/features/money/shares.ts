import { systemClock } from "../../lib/clock.ts";
import type { Day, Month } from "./calendar.ts";
import { MOST_PEOPLE, type AskPart, type Share, type SplitProblem } from "./split.ts";

// Asking for new shares and answering: what a press can say, and what each person may be told. The rows are in `store/shares.ts`.

/** One line of the maker's form. No handle means the maker's own share. */
export interface WantedShare {
  handle: string | null;
  percent: number;
}
/**
 * `person`: someone can't be added. It never says who or why, so it tells nobody that they were blocked, or that an account is on
 * hold. `open`: the open ask or the agreed shares aren't the ones the asker knew of. `missing`: the asker makes no games. `leaving`:
 * someone who shares is closing their account, so nobody can get their yes. `wait`: someone said no and can't be asked again yet. `today`:
 * someone was asked today already and didn't answer. `fresh`: too many new people in one day. `pool`: the maker is asking about the pool for
 * creators, and one question about money at a time is enough.
 */
export type AskProblem = SplitProblem | "person" | "open" | "missing" | "leaving" | "wait" | "today" | "fresh" | "pool";
/** What asking came to. A `wait` says who said no and the day they can be asked again, `today` who has to wait until tomorrow, and `open` names the ask to look at first. */
export type AskAnswer = { asked: string } | { problem: Exclude<AskProblem, "wait" | "today" | "open"> } | { problem: "open"; id: string | null }
  | { problem: "wait"; names: (string | null)[]; from: Day } | { problem: "today"; names: (string | null)[] };

/** How many people who don't share yet one maker can ask in a day. */
export const FRESH_A_DAY = 5;

/** The asker can ask everyone again, or take the ask back. Everyone else says yes or no. */
const REPLIES = ["yes", "no", "again", "take_back"] as const;
export type ShareReply = (typeof REPLIES)[number];
export const isShareReply = (said: unknown): said is ShareReply => (REPLIES as readonly unknown[]).includes(said);
/**
 * Where the ask is after a press. `over`: it had ended. `changed`: someone answered since the asker looked. `wait`: someone said no
 * and can't be asked again yet. `stuck`: someone in it is closing their account. The last four change nothing.
 */
export type ShareAskNow = "open" | "agreed" | "taken_back" | "missing" | "over" | "changed" | "wait" | "stuck";

/**
 * The UTC day the live Privacy page first said `Who shares your studio's money`, as "2027-01-31". Null until it does, and that is the
 * one gate for asking, the public page and the line itself. Set it only with the owner's yes, in the commit that moves
 * `PRIVACY_CHANGED` to that day and `OWNER_READ` to the time of the yes. A test holds them together.
 * The line says "who said yes", and a no is kept too, while its ask is open and until the 8th day after it. So it has to say that first, and the owner reads it before this has a day.
 */
export const SHARES_SINCE: string | null = null;
/**
 * Whether a maker may ask to share their studio's money, and anyone may see who does: from the start of that UTC day on. A preview is
 * always open, because nobody real is there.
 */
export const sharesOpen = (root: { auth: { production: boolean } }, since: string | null = SHARES_SINCE, clock = systemClock) =>
  !root.auth.production || since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10);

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
/** Who may see a studio's public page. `friends`: only the maker's friends, because the maker is under 18. `out`: there is one now. */
export interface PageSeen {
  out: boolean;
  friends: boolean;
}
/** One ask, as someone in it sees it. The new shares count from `from`, or would if the last yes came now. */
export interface ShareAskView {
  id: string;
  state: "open" | "agreed" | "taken_back";
  asker: string | null;
  /** The asker's Ruken address. */
  handle: string | null;
  yours: boolean;
  /** The reader is 18, or was when they said yes, so the public page can show their name. */
  adult: boolean;
  seen: PageSeen;
  /** Someone in it is closing their account, so it can't finish. */
  stuck: boolean;
  /** For whoever asked: the day they can ask again after a no. Null when they can already. */
  again: Day | null;
  /** Everyone agreed, and shares agreed later have taken the place of these. */
  replaced: boolean;
  from: Month;
  people: AskedSharer[];
}

/** Someone in a studio's shares: what they have this month, what they have from the next one on, and what the open ask would give them. */
export interface StudioSharer extends Sharer {
  next: number;
  asked: number | null;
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
  ask: { id: string; waitsFor: (string | null)[]; stuck: boolean } | null;
  /** The maker's newest ask is over and changed nothing. Nobody else is told. */
  ended: boolean;
}
/** The rows about shares on Money: the asks that name someone, the ones that wait for them first, and each studio they share. */
export interface SharesOnMoney {
  asks: { id: string; asker: string | null; handle: string | null; answer: AskPart["answer"] }[];
  studios: (StudioShares & { name: string | null; handle: string | null; yours: boolean; /** The address of its public page, where the reader may open one. */ page: string | null;
    /** Only the maker's friends can open that page. */ friends: boolean })[];
}
/** What the maker's form starts from. `instead` is their open ask, and `agreed` the ask the newest agreed shares came from. */
export interface ShareForm {
  studio: string;
  lines: FormShare[];
  seen: PageSeen;
  instead: string | null;
  agreed: string | null;
}

/** A studio's shares as anyone may see them. No name: that person's page isn't open to the reader. Nothing here is an amount. */
export interface PublicSplit {
  studio: string;
  /** Only the maker's friends can see it. */
  friends: boolean;
  shares: { name: string | null; percent: number }[];
}

/** What a person is told of another's answer. Only the asker learns of a no. To the others that person hasn't said yes yet. */
export const heard = (answer: AskPart["answer"], mayKnow: boolean): AskedSharer["says"] => answer === "yes" || answer === "no" && mayKnow ? answer : "waiting";

const SAYS: readonly unknown[] = ["yes", "no", "waiting"] satisfies AskedSharer["says"][];
/** What the asker saw everyone say, in the order of the page. An ask can name everyone in the old shares and the new. */
export const isSeen = (seen: unknown): seen is AskedSharer["says"][] => Array.isArray(seen) && seen.length <= 2 * MOST_PEOPLE && seen.every(says => SAYS.includes(says));

/** The largest share first. Two that are equal keep one order. */
export const bySize = (a: Share, b: Share) => b.percent - a.percent || (a.userId < b.userId ? -1 : 1);
