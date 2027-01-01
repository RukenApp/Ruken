import type { LimitKind } from "../people/people.browser.ts";
import type { Viewer } from "../accounts/accounts.browser.ts";

export type Player = Pick<Viewer, "userId" | "ageBand" | "teams" | "personId">;
export type Mark = "like" | "save" | "repost";
export type TasteKind = "game" | "maker" | "genre" | "mood";
export type Direction = "more" | "less" | "none";
export interface Taste {
  game: string;
  kind: TasteKind;
  direction: Direction;
}
export interface Target {
  id: string;
  makerUserId: string;
  genres: string[];
  moods: string[];
  releasedAt: Date | null;
}
export type Change =
  | ({ kind: "person-limit"; limit: LimitKind; on: boolean } & ({ otherId: string } | { handle: string }))
  | { kind: "mark"; gameId: string; mark: Mark; on: boolean }
  | { kind: "follow-game" | "wishlist"; gameId: string; on: boolean }
  | { kind: "follow-maker"; makerId: string; on: boolean }
  | { kind: "taste"; gameId: string; choice: TasteKind; direction: Direction }
  | { kind: "learning"; on: boolean }
  | { kind: "fresh" }
  | { kind: "delete-chip"; chipId: string };

/**
 * What makes a case somebody's own: they wrote or made what it is about (`yours`), they reported it or something under it, it is
 * someone else's post on their game, a reported reply under it is theirs (`part_yours`), or they made the call that somebody
 * asked us to look at again (`first_call`).
 */
export type Own = "yours" | "reported" | "on_your_game" | "part_yours" | "first_call" | null;
/** What the reports queue needs of each thing in it. `since` is when the oldest report still open was made. */
export type Waiting = { count: number; since: string; version: string; own: Own };
/**
 * What a writer is told of a hidden post of theirs. `checking` is every one that our AI hid and nobody has decided. It reads the
 * same whatever it was hidden for, and its words stay on the server, so nothing here says that one is looked at more closely.
 */
export type Hidden = "checking" | "down";
export type Refusal = 403 | 404 | 409;
export type Result = Record<string, boolean | number | string>;
export type Answer = Refusal | { limited: number } | { result: Result };
export type Undo =
  | { type: "person_limit"; otherId: string; limit: LimitKind; on: boolean }
  | { type: "wishlist"; id: string; gameId: string; addedAt: string; createdAt: string }
  | { type: "talk_send"; ids: string[] }
  | { type: "send"; ids: string[] }
  | { type: "remove"; gameId: string; removedAt: string | null }
  | { type: "fresh"; chips: Chip[]; resetAt: string | null; asked: Asked[] };

type Chip = {
  id: string;
  kind: TasteKind;
  direction: "more" | "less";
  value: string;
  makerUserId: string | null;
  gameId: string | null;
  createdAt: string;
};
type Asked = { id: string; gameId: string; askedAt: string; answer: "yes" | "no" | null };

export interface ActionRepository {
  game(viewer: Player, slug: string): Promise<Target | null>;
  maker(handle: string): Promise<{ userId: string } | null>;
  save(viewer: Player, id: string, change: Change): Promise<Answer>;
}
