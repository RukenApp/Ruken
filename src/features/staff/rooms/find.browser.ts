import { match } from "../../../params/id.ts";
import type { PutUp } from "./child-safety.browser.ts";
import type { RefundView } from "./refunds.browser.ts";
import type { Standing } from "./safety.browser.ts";

export { default as Find } from "../Find.svelte";
export { default as AccountPage } from "../AccountPage.svelte";
export { default as StaffError } from "../StaffError.svelte";

export type PersonState = "member" | "maker" | "staff" | "paused" | "gone" | "leaving";
export interface PersonFound {
  id: string;
  name: string;
  handle: string | null;
  since: string;
  state: PersonState;
  reported: boolean;
  /** The strikes that count against them now, for someone who may put them on staff. */
  strikeCount?: number;
}
/** `makerId` is null when Ruken keeps the game for someone who left. */
export interface GameFound {
  id: string;
  name: string;
  maker: string;
  makerId: string | null;
}
/** Nothing but the digits and signs a phone number is typed with. */
export const PHONE_SIGNS = /^[\d\s+().\p{Pd}−]+$/u;
/** What a search answers. A phone number finds people alone. */
export interface Found {
  by: "words" | "phone";
  people: PersonFound[];
  games: GameFound[];
}
export interface FindView {
  now: number;
  lately: { id: string; name: string; at: string }[];
}

/** The name in an address, however much of it was typed. */
export const handleIn = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/^(?:https?:\/\/)?(?:www\.)?ruken\.io\//, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");

/** Where an account opens. A preview's made-up ids are not of the shape the address takes, so those have none. */
export const accountAddress = (id: string | null) => (id && match(id) ? "/staff/accounts/" + id : undefined);

export type GameState = "draft" | "waiting" | "live" | "sent_back" | "taken_off" | "taken_down";
export type ReportKind = "page" | "game" | "review" | "answer" | "talk" | "reply" | "maker" | "player";
/** `by` is null for someone who left. */
export interface Note {
  id: string;
  words: string;
  by: string | null;
  at: string;
}
/** An account as its page opens. It holds no phone number and no sign-in place, and nothing here may add one. */
export interface AccountView extends PersonFound {
  now: number;
  own: boolean;
  /** Nobody else on staff could make a call on this person's own account. */
  solo: boolean;
  /** May pick "The law" as a why. */
  law: boolean;
  page: "up" | "down" | "off" | null;
  games: { id: string; name: string; state: GameState; href: string | null }[];
  reports: { kind: ReportKind; count: number }[];
  standing: Standing;
  /** May give a strike and suspend. */
  strikes: boolean;
  /** May lift a suspension. */
  lifts: boolean;
  refund: RefundView;
  /** A member now. */
  member: boolean;
  /** How many extras they bought, or null where nobody ever bought or can buy one. Which ones is behind the why. */
  extras: number | null;
  /** Where those are decided, for someone who may. */
  decide: string | null;
  /** What they have up, for someone who may lock it. Empty for anyone else. */
  pictures: PutUp[];
  /** The Owner looks, who reports a locked one themselves. */
  owner: boolean;
  happened: { id: string; action: string; room: string; by: string | null; at: string }[];
  /** False when `happened` holds this person's own lines alone. */
  everyones: boolean;
  notes: Note[];
  olderNotes: boolean;
}

export const WHYS = ["help", "report", "money", "law"] as const;
export type Why = (typeof WHYS)[number];
/** What a why opens. */
export interface Details {
  phone: string | null;
  /** For someone who signs in with one. */ email?: string;
  /** The names of the extras they bought, newest first. */ extras: string[];
  places: { id: string; device: "phone" | "tablet" | "computer"; place: string; at: string }[];
}
export const NOTE_LONGEST = 1000;
