import { makeFormat } from "../../lib/words/format.ts";
import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { pickStaffWords } from "../../lib/words/staff/index.ts";
import type { StaffWords } from "../../lib/words/staff/shape.ts";
import type { Own, Waiting } from "../actions/actions.browser.ts";
import type { ListingToCheck, WaitingListing } from "../checks/checks.browser.ts";
import type { Part } from "../games/games.browser.ts";
import type { AiView, Seen } from "./finding.ts";
import type { PutUp } from "./rooms/child-safety.browser.ts";
import type { ServiceState } from "./rooms/set-up.browser.ts";

/** The press on a game that someone else makes, and why, when this person still has the others. `not_copied`: nobody can let it in yet. */
type Rest = "down_reported" | "down_yours" | "let_in" | "let_in_first" | "not_copied" | null;
/** Where the account of whoever wrote a reported thing opens, for someone who may look one up. */
type Account = string | null;
type Kind = "game" | "back" | "update";
export interface Queue {
  now: number;
  waiting: { game: string; name: string; maker: string; kind: Kind; since: string; flagged: boolean; seen?: Seen }[];
  /** The extras and achievements that wait too, after the games. */
  listings: WaitingListing[];
  week: { day: string; taken: number; seats: number };
}
export type Listing = ListingToCheck & { own: Own };
export interface Review {
  slug: string; name: string; maker: string; kind: Kind; admitted: number; version: string; own: Own; rest: Rest;
  canPlay: boolean; waiting: boolean; canRemove: boolean; decided: string | null; parts: Part[];
  /** Why the maker says the last decision was wrong, when a person has to look again, and whether that decision was our AI's. */
  asked: { words: string; byAi: boolean } | null;
  rows: { title: string; value: string | null; before: string | null }[];
  clips: { label: string; src: string; poster: string; held: boolean }[];
  pictures: { src: string; held: boolean }[];
  updates: { title: string; body: string; picture: string | null }[];
  changes: string[]; findings?: string[]; outside?: string[]; sites: string | null; size: string | null;
  files: { path: string; bytes: number }[];
  /** What the AI found. Null when nothing is waiting to be judged. */
  ai: AiView | null;
  /** Null where there is nothing to say of it or to press. */
  store: GameStore | null;
}
/** One game's store: who made the game, who turned the store off, when and why, or null while it is on, and whether this person may turn it. */
export interface GameStore { maker: string; off: { by: string | null; at: string; why: string } | null; can: boolean }
export type Report = { reason: string; note: string | null; changedAt: Date };
/** One reported thing. `id` is what its address needs. `about` is its game, or the address of a page. */
export type ReportRow = Waiting & {
  kind: "game" | "page" | PostKind | "maker" | "player"; id: string; title: string | { stars: number }; about: string | null;
  /** Who said they would look, when somebody did. A name is null when they left. */
  taken: { you: true } | { you: false; name: string | null } | null;
  /** What the AI made of it, once it has looked. */
  seen?: Seen;
};
/** `stores` are the games whose store is off, for whoever may turn it on again: each opens with no report left too. */
export interface ReportQueue { now: number; rows: ReportRow[]; stores: { slug: string; name: string; by: string | null; at: string }[] }
/** A reported page as a visitor sees it. `takenDown`: Ruken did it, and not its owner. `pictures`: what this person may lock on it. */
export interface ReportedPage {
  handle: string; name: string; oneLine: string; photo: string | null; banner: string | null; links: { title: string; url: string }[];
  account: Account; listed: boolean; takenDown: boolean; version: string; own: Own; ai: AiView | null; reports: Report[]; pictures: PutUp[]; /** The Owner looks. */ owner: boolean;
}
export interface Reported {
  slug: string; name: string; state: string; version: string; own: Own; rest: Rest; canRemove: boolean; ai: AiView | null; reports: Report[];
  store: Review["store"];
}

export function waited(since: string, now: number, locale: string) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60000));
  const unit = minutes >= 1440 ? "day" : minutes >= 60 ? "hour" : "minute";
  const count = Math.floor(minutes / (unit === "day" ? 1440 : unit === "hour" ? 60 : 1));
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-count, unit);
}

/** How long something has waited, as in `2 days`. */
export function age(since: string, now: number, locale: string) {
  const minutes = Math.max(1, Math.floor((now - Date.parse(since)) / 60000));
  const [unit, size] = minutes >= 1440 ? ["day", 1440] : minutes >= 60 ? ["hour", 60] : ["minute", 1];
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(Math.floor(minutes / size));
}

/** The reasons a page can be reported and taken down for, as its reporter read them. Its owner reads the same ones back. */
export const pageReasons = (locale: string): Record<string, string> => ({ ...pickProfileWords(locale).pageReport.reasons, other: pickStaffWords(locale).reasons.other });
export const choicesOf = (reasons: Record<string, string>) => Object.entries(reasons).map(([value, title]) => ({ value, title }));

/** What the Owner's rooms say while a child safety case has no report. */
export const toReport = ({ count, since, now }: { count: number; since: string; now: number }, { childSafety, locale }: StaffWords) =>
  childSafety.toReport(count, waited(since, now, locale));

/** A day in full, such as December 29, 2026. Ruken's days are Chicago's. */
export const dayOf = (at: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "America/Chicago" }).format(new Date(at));

/** What the AI costs and what a member paid are in US dollars, wherever staff are. */
/** How a part of Ruken is now. Nobody else does the AI's writing while it rests. */
export const serviceLine = (name: string, state: ServiceState, up: StaffWords["setUp"]["up"]) => name === "writer" && state === "resting" ? up.rests : up[state];
export const dollars = (cents: number, locale: string) => makeFormat({ language: locale }).price(cents, "USD");

/** A time of day in Chicago, such as 1:50 PM CST. */
export const timeOf = (at: string | number, locale: string) =>
  new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago", timeZoneName: "short" }).format(new Date(at));

/** The part of the day in Chicago, whose days are Ruken's. */
export function partOfDay(now: number): "morning" | "afternoon" | "evening" {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Chicago" }).format(now));
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

export function visit(path: string) {
  location.assign(path);
}

export type PostKind = "review" | "answer" | "talk" | "reply";
export type ReportedPost = {
  kind: PostKind; id: string; words: string | null; stars?: number | null; game: { name: string };
  writer: string; account: Account; version: string; own: Own; ai: AiView | null; title?: string;
  reports: { reason: "not_for_kids" | "hateful" | "scam" | "private_info" | "other"; note: string | null; at: string }[];
};
