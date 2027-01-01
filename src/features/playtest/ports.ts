import type { Viewer } from "../accounts/accounts.browser.ts";
import type { GamePage } from "../games/games.browser.ts";
import type { Friend } from "../sends/sends.browser.ts";
import type { LookRow } from "./look.ts";

export type Player = Pick<Viewer, "userId" | "ageBand" | "teams">;
export type PlayerAction = "ask" | "leave" | "withdraw";
export type Decision = "yes" | "no" | "stop" | "undo";
export type MakerAction = { asking: boolean } | { link: "get" | "new" } | { action: Decision; id: string };

export type InviteFriend = Friend & { invited: boolean };

export interface Person {
  handle?: string | null;
  id: string;
  name: string | null;
  photo: string | null;
  at: string;
}

/** The longest either list gets. */
export const MOST_SHOWN = 1000;

export interface Room {
  name: string;
  slug: string;
  asking: boolean;
  waiting: Person[];
  playing: Person[];
  /** Whether there are more of either than these. */
  more: { waiting: boolean; playing: boolean };
}

export interface Game {
  id: string;
  slug: string;
  name: string;
  makerUserId: string;
  playtestAsking: boolean;
  releasedAt: Date | null;
  state: string;
  ageRating: "age_3" | "age_7" | "age_12" | "age_16" | "age_18" | null;
  playtesters: LookRow[];
}

export interface PlaytestStore {
  game(slug: string, userId?: string): Promise<Game | null>;
  /** `undated`: a game with no day of its own can be playtested too, because Ruken isn't open yet. */
  badges(ids: string[], viewer: Player | null, now: Date, undated: boolean): Promise<string[]>;
  change(gameId: string, userId: string, action: PlayerAction | "link", now: Date): Promise<void>;
  /** The newest `show` who ask and the newest `show` who play. `by`: the maker, and who opened it for them. */
  people(
    gameId: string,
    by: string[],
    show: number,
    handles?: boolean,
  ): Promise<Pick<Room, "waiting" | "playing" | "more">>;
  /** Which of these handles play it. */
  playingOf(gameId: string, handles: string[]): Promise<Set<string>>;
  /** How many wait for an answer. */
  waiting(gameId: string, by: string[]): Promise<number>;
  /** The row of the one with this handle. */
  idOf(gameId: string, handle: string, state: "asked" | "in", by: string[]): Promise<string | null>;
  /** Whether either of the two blocked the other. */
  apart(userId: string, otherId: string): Promise<boolean>;
  decide(gameId: string, id: string, action: Decision, now: Date): Promise<void>;
  link(gameId: string, rotate: boolean, now: Date, token: string): Promise<string>;
  resolve(token: string): Promise<{ game: Game; active: boolean } | null>;
}

interface TryRow {
  token: string;
  madeAt: Date;
}
export interface TryStore {
  linkOf(gameId: string): Promise<TryRow | null>;
  /** The first link of a game, or the next one in place of `old`. Two asks at once end with one link, which both are given: the first to be kept. */
  make(gameId: string, link: TryRow, old?: string): Promise<TryRow>;
  find(token: string): Promise<{
    madeAt: Date;
    game: Pick<Game, "slug" | "makerUserId" | "state" | "releasedAt" | "ageRating"> &
      Record<"contentMarks" | "heldContentMarks", GamePage["marks"]>;
  } | null>;
}

export type LibraryTest = {
  state: "in" | "asked";
  game: Pick<Game, "id" | "slug" | "name" | "releasedAt" | "state">;
};
export type ReadPlaytests = (viewer: Player) => Promise<LibraryTest[]>;
