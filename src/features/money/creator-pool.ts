import type { Day, Month } from "./calendar.ts";
import type { PoolDeal } from "./creators.ts";
import type { AskedSharer } from "./shares.ts";

// What a studio gives creators, and asking everyone who shares its money about that: what a press can say, and what each person may be
// told. The rows are in `store/creator-pool.ts`.

/** The percents of what its games make that a studio can give creators. 0 is off. The database allows no others. */
export const POOL_PERCENTS: readonly number[] = [0, 5, 10, 15, 20];
/** The percents of that which can go to fan clips. Streams have the rest. */
export const CLIP_PERCENTS: readonly number[] = [70, 50, 30];
/** Whether someone may ask for this. */
export const isPoolDeal = (wanted: { percent: unknown; clips: unknown }): wanted is PoolDeal =>
  (POOL_PERCENTS as readonly unknown[]).includes(wanted.percent) &&
  (CLIP_PERCENTS as readonly unknown[]).includes(wanted.clips);

/** A deal everyone agreed to. It is never edited: a change is a new one, from a later month. */
export interface AgreedDeal extends PoolDeal {
  id: string;
  from: Month;
  at: Date;
}
/** What a studio gives in a month: the newest deal whose first month has come. Of two from one month the last one agreed to counts. Null when there never was one. */
export function dealIn(month: Month, versions: readonly AgreedDeal[]): PoolDeal | null {
  const newest = versions
    .filter(({ from }) => from <= month)
    .sort((a, b) =>
      a.from !== b.from ? (a.from < b.from ? 1 : -1) : b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1),
    )[0];
  return newest ? { percent: newest.percent, clips: newest.clips } : null;
}
/** Whether this would change nothing. Off is off, however it would be split. */
export const sameDeal = (now: PoolDeal | null, wanted: PoolDeal) =>
  (now?.percent ?? 0) === wanted.percent && (!wanted.percent || now?.clips === wanted.clips);

/** The asker can take the question back. Everyone else says yes or no. */
const REPLIES = ["yes", "no", "take_back"] as const;
export type PoolReply = (typeof REPLIES)[number];
export const isPoolReply = (said: unknown): said is PoolReply => (REPLIES as readonly unknown[]).includes(said);

/**
 * What asking came to. `agreed`: nobody else had to say yes. `missing`: the asker makes no games. `shares`: new shares are being asked about,
 * and one question about money at a time is enough. `open`: this one is being asked already. `same`: nothing would change. `leaving`: someone
 * who shares is closing their account, so nobody can get their yes. `wait`: someone said no, and nobody is asked again before that day.
 * `today`: someone was asked today already and didn't answer.
 */
export type PoolAskAnswer =
  | { asked: string; agreed: boolean }
  | { problem: "missing" | "shares" | "same" | "leaving" | "today" }
  | { problem: "open"; id: string }
  | { problem: "wait"; from: Day };
/** Where the question is after a press. `over`: it had ended. `stuck`: someone in it is closing their account. The last three change nothing. */
export type PoolAskNow = "open" | "agreed" | "taken_back" | "missing" | "over" | "stuck";

/** One question, as someone in it sees it. The deal counts from `from`, or would if the last yes came now. */
export interface PoolQuestion {
  id: string;
  state: "open" | "agreed" | "taken_back";
  asker: string | null;
  yours: boolean;
  deal: PoolDeal;
  from: Month;
  /** Someone in it is closing their account, so it can't finish. */
  stuck: boolean;
  /** Everyone who was asked, the asker first. Only the asker reads a no. Nobody is here once it was taken back. */
  people: { name: string | null; you: boolean; asker: boolean; says: AskedSharer["says"] }[];
}
/** What a studio gives creators, as someone who shares its money sees it. Nothing here is an amount. */
export interface StudioPool {
  yours: boolean;
  /** This month's deal, and the one from the next month on. */
  now: PoolDeal | null;
  next: PoolDeal | null;
  /** The month `next` starts in. */
  from: Month;
  ask: PoolQuestion | null;
  /** For the maker, after a no: the day they can ask again. */
  again: Day | null;
  /** For the maker, for 30 days: their newest question is over and changed nothing. It never says why, so they read no no into it. */
  ended: boolean;
  /** For the maker: new shares are being asked about, so this can't be. Not everyone who reads the rest is in that ask. */
  shares: boolean;
}

export interface PoolAskPage {
  ask: PoolQuestion;
  now: PoolDeal | null;
  next: PoolDeal | null;
  again: Day | null;
  shares: { name: string | null; percent: number }[];
}

/** Only these fields may reach the page. A missing side is withheld even when it has ten, to protect the other side. */
export interface PoolGame {
  game: string;
  month: Month;
  cents: number;
  players?: number;
  clips?: number | "few";
  streams?: number | "few";
  creators: { name: string | null; players: number | "few"; cents?: number }[];
}
export interface PoolPage extends StudioPool {
  shared: boolean;
  games: PoolGame[];
}
export interface PoolsOnMoney {
  asks: { id: string; asker: string | null; answer: "yes" | "no" | null }[];
  own:
    | (Pick<StudioPool, "now" | "next" | "from" | "ended"> & {
        games: (Omit<PoolGame, "creators" | "clips" | "streams"> & { creators: number })[];
      })
    | null;
}
