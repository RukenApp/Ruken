import type { SaidReason, TeamRole } from "../accounts/accounts.browser.ts";

/** People on one team, and those asked onto it. */
export const TEAM_MOST = 30;
/** Studios one person can own. */
export const STUDIOS_MOST = 10;
/** Every press about a team, for one person. */
export const TEAM_CHANGES = { max: 60, windowMs: 60 * 60_000 };
/** Invites one person can send, so nobody's inbox fills up. */
export const INVITES = { max: 20, windowMs: 24 * 60 * 60_000 };

export const ROLES = ["owner", "edit", "numbers"] as const satisfies readonly TeamRole[];
export const isRole = (said: unknown): said is TeamRole => (ROLES as readonly unknown[]).includes(said);

/** A Ruken address as someone types it or copies it, as it is kept: `leo`, `@leo` or `ruken.io/@leo`. */
export const typedHandle = (typed: string) =>
  typed
    .trim()
    .toLowerCase()
    .replace(/^(?:https?:\/\/)?(?:www\.)?ruken\.io\//, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
/** The address a new studio's name asks for: "Fern Nights!" is `fernnights`. */
export const handleFrom = (name: string) =>
  name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 30);

/**
 * Why nothing changed. `person`: nobody on Ruken who can be asked has that address. It never says that they exist, blocked the asker or are
 * under 18. `young`: who presses is under 18. `notOwner`: who they picked can't be an Owner now, and never why. `notEditor`: the same for someone who can edit. `last`: the only Owner has to say who takes over. `gone`: the studio, the person or
 * the invite isn't there any more, or it isn't theirs to change.
 */
export type TeamProblem =
  | "name"
  | "handle"
  | "taken"
  | "most"
  | "young"
  | "notOwner"
  | "notEditor"
  | "person"
  | "member"
  | "asked"
  | "full"
  | "last"
  | "gone"
  | "many";
export type Outcome<T = object, Why extends string = never> = ({ done: true } & T) | { problem: TeamProblem | Why };

/** Why a game can't move into a studio now: Ruken is checking it, took it down, or it has made money. */
export type Stays = "waiting" | "down" | "money";
export interface MoveView {
  games: { slug: string; name: string; stays: Stays | null }[];
  /** Those they are an Owner of, and whether they work there now. */
  studios: { id: string; name: string; now: boolean }[];
}

export interface TeamPerson {
  handle: string;
  name: string;
  photo: string | null;
  role: TeamRole;
  you: boolean;
  /** They are on the studio's page. */
  shown: boolean;
  /** Who looks is under 18, so they are never on it. Only on their own row. */
  young?: boolean;
  /** Whether they can be made an Owner, or be let edit: they are 18 or over, here, and not on hold. Only for an Owner to read. */
  mayOwn?: boolean;
}
export interface TeamView {
  id: string;
  name: string;
  handle: string;
  /** What the person who looks is there. */
  role: TeamRole;
  people: TeamPerson[];
  /** Who was asked and hasn't answered. Only for an Owner. */
  asked: { handle: string; name: string; photo: string | null; role: TeamRole }[];
  /** The only Owner has to say who takes over before they go. */
  last: boolean;
}
export interface StudioRow {
  /** Null for their own. */
  id: string | null;
  handle: string | null;
  name: string;
  photo: string | null;
  /** Whether its page is up. */
  listed: boolean;
  role: TeamRole | null;
  games: number;
  now: boolean;
  /** Ruken paused it, so nobody works in it now. */
  paused: boolean;
}
/** One account someone may use Ruken as: themselves, or a studio they own or can edit. */
export interface Account {
  /** Null for themselves. */ id: string | null;
  name: string;
  photo: string | null;
  role: TeamRole | null;
  now: boolean;
  /** What is new in its inbox. */ news: number;
}
/** Something someone on the team did as the studio. */
export interface Act {
  id: number;
  at: Date;
  /** Null once they left the team. */ by: { name: string; me: boolean; photo: string | null } | null;
  what: "follow" | "like" | "save";
  /** False when they undid it. */ on: boolean;
  /** The maker or the game it was about. */ about: string;
  /** Where that is, while it is there. */ href: string | null;
}
export interface HeldTeam {
  id: string;
  name: string;
  /** Null when it is closed for good. */
  until: Date | null;
  /** Null for someone who isn't an Owner. */
  reason: SaidReason | null;
  /** They are its only Owner, who can't leave it now. */
  last: boolean;
}
export interface Invitation {
  id: string;
  studio: string;
  by: string;
  role: TeamRole;
  /** Who was asked is under 18. */ young: boolean;
  people: { name: string; photo: string | null }[];
}
