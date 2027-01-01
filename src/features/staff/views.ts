import { makeFormat } from "../../lib/words/format.ts";
import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { pickStaffWords } from "../../lib/words/staff/index.ts";
import type { StaffWords } from "../../lib/words/staff/shape.ts";
import type { RecordLine } from "../record/record.browser.ts";
import type { Own, Waiting } from "../actions/actions.browser.ts";
import type { LanguagesToCheck, ListingToCheck, WaitingListing } from "../checks/checks.browser.ts";
import type { Part } from "../games/games.browser.ts";
import type { Word } from "../looks/looks.browser.ts";
import type { AiView, Seen } from "./finding.ts";
import type { MayLock, PutUp } from "./rooms/child-safety.browser.ts";
import type { ServiceState } from "./rooms/set-up.browser.ts";

/** The press on a game that someone else makes, and why, when this person still has the others. `not_copied`: nobody can let it in yet. */
type Rest = "down_reported" | "down_yours" | "let_in" | "let_in_first" | "not_copied" | null;
/** Where the account of whoever wrote a reported thing opens, for someone who may look one up. */
type Account = string | null;
type Kind = "game" | "back" | "update";
export interface Queue {
  now: number;
  waiting: { game: string; name: string; maker: string; kind: Kind; since: string; flagged: boolean; seen?: Seen }[];
  /** The extras, achievements and versions that wait too, after the games. */
  listings: WaitingListing[];
  week: { day: string; taken: number; seats: number };
}
/** What our AI says beside a clip or a picture of a game. Null is one it was asked about with no answer, and nothing is one it wasn't asked about. */
interface Said {
  ai?: Word | null;
}
/**
 * What a game shows of itself. `key` is the file it was made from. `held`: it waits for a check, so players don't see it yet. `extra` is the
 * name of what a picture sells, for one in the game's store.
 */
export interface Media {
  clips: ({ key: string; label: string; src: string; poster: string; held: boolean } & Said)[];
  pictures: ({ key: string; src: string; held: boolean; extra?: string } & Said)[];
}
/** A game on its case, where this person may lock a clip or a picture of it, or not. `locks`: staff can lock those at all. */
interface InGame extends Media {
  lock: MayLock;
  locks: boolean;
}
/** An extra, an achievement or a version that waits. `pictures` has each picture of the extra once, though a change can keep the one it has. */
export type Listing = ListingToCheck &
  Omit<InGame, "clips"> & {
    own: Own;
    /** Whether this person played it since it was sent, which a yes needs. Nobody plays a language. */ played: boolean;
    /** What a machine found in the files of a version. */ findings?: string[];
  };
/** The languages of one game that wait, read on one page. */
export type Languages = LanguagesToCheck & { own: Own };
/** One clip or picture that somebody is about to lock, for the card that asks. `go` locks it, and `back` is the card closed. */
export interface LockAsk {
  about: string;
  go: () => void;
  back: () => void;
}
export interface Review extends InGame {
  slug: string;
  name: string;
  maker: string;
  kind: Kind;
  admitted: number;
  version: string;
  own: Own;
  rest: Rest;
  canPlay: boolean;
  /** Whether this person played it since it was sent in or last changed, which a yes needs. */
  played: boolean;
  waiting: boolean;
  canRemove: boolean;
  parts: Part[];
  /** The last call on it, while nothing about it waits. `day` is when that goes out, for one that is still to come. */
  decision: {
    did: "gameIn" | "gameBack" | "tookDown";
    by: Pick<RecordLine, "actor" | "actorName">;
    at: string;
    day: string | null;
  } | null;
  /** Why the maker says the last decision was wrong, when a person has to look again, and whether that decision was our AI's. */
  asked: { words: string; byAi: boolean } | null;
  rows: { title: string; value: string | null; before: string | null }[];
  updates: {
    title: string;
    body: string;
    picture: ({ key: string; src: string } & Said) | null;
    /** The picture still waits for a check. */ held: boolean;
  }[];
  changes: string[];
  findings?: string[];
  outside?: string[];
  sites: string | null;
  size: string | null;
  files: { path: string; bytes: number }[];
  /** What the AI found. Null when nothing is waiting to be judged. */
  ai: AiView | null;
  /** Null where there is nothing to say of it or to press. */
  store: GameStore | null;
}
/** One game's store: who made the game, who turned the store off, when and why, or null while it is on, and whether this person may turn it. */
export interface GameStore {
  maker: string;
  off: { by: string | null; at: string; why: string } | null;
  can: boolean;
}
export type Report = { reason: string; note: string | null; changedAt: Date };
/** One reported thing. `id` is what its address needs. `about` is its game, or the address of a page. */
export type ReportRow = Waiting & {
  kind: "game" | "page" | PostKind | "maker" | "player";
  id: string;
  title: string | { stars: number };
  about: string | null;
  /** Somebody reported it for harm to a child, a private picture or danger to someone. */
  urgent?: boolean;
  /** Who said they would look, when somebody did. A name is null when they left. */
  taken: { you: true } | { you: false; name: string | null } | null;
  /** What the AI made of it, once it has looked. */
  seen?: Seen;
};
/** `stores` are the games whose store is off, for whoever may turn it on again: each opens with no report left too. */
export interface ReportQueue {
  creators?: { id: string; kind: "clip" | "stream"; game: string; since: Date; count: number; harm: boolean }[];
  now: number;
  rows: ReportRow[];
  stores: { slug: string; name: string; by: string | null; at: string }[];
}
/** Only the case and aggregate counts reach the screen. Reporters stay private. */
export interface ReportedCreator {
  id: string;
  kind: "clip" | "stream";
  state: string;
  name: string;
  game: string;
  watched: number;
  video: string | null;
  caption: string | null;
  round: number | null;
  place: "twitch" | "kick" | null;
  channel: string | null;
  open: boolean;
  appealed: boolean;
  stopped: boolean;
  hiding: boolean;
  prior: number;
  today: number;
  accounts: number;
  same: number;
  own: Own;
  account: Account;
  mayLock: boolean;
  ai: string | null;
  reports: { reason: string; note: string | null }[];
}
/** A reported page as a visitor sees it. `takenDown`: Ruken did it, and not its owner. `pictures`: what this person may lock on it. */
export interface ReportedPage {
  handle: string;
  name: string;
  oneLine: string;
  photo: string | null;
  banner: string | null;
  links: { title: string; url: string }[];
  account: Account;
  listed: boolean;
  takenDown: boolean;
  version: string;
  own: Own;
  ai: AiView | null;
  reports: Report[];
  pictures: PutUp[];
  /** The Owner looks. */ owner: boolean;
}
/** A reported game, with what players see of it now. */
export interface Reported extends InGame {
  slug: string;
  name: string;
  state: string;
  version: string;
  own: Own;
  rest: Rest;
  canRemove: boolean;
  ai: AiView | null;
  reports: Report[];
  store: Review["store"];
  maker: string;
  oneLine: string | null;
  about: string | null;
  /** Its own page, where anyone can play it. Null while it is off Ruken. */ href: string | null;
}

/** How long ago something was, as in `2 days ago`. From a whole day on it counts days of the calendar, so `yesterday` is the day before. */
export function waited(since: string, now: number, locale: string) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60000));
  const days =
    minutes < 1440 ? 0 : Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(Date.parse(since)))) / 86_400_000);
  const [count, unit] = days
    ? ([days, "day"] as const)
    : minutes >= 60
      ? ([Math.floor(minutes / 60), "hour"] as const)
      : ([minutes, "minute"] as const);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-count, unit);
}
/** The Chicago day a moment falls on, as 2026-12-23. */
const dayKey = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(at);

/** How long something has waited, as in `2 days`. */
export function age(since: string, now: number, locale: string) {
  const minutes = Math.max(1, Math.floor((now - Date.parse(since)) / 60000));
  const [unit, size] = minutes >= 1440 ? ["day", 1440] : minutes >= 60 ? ["hour", 60] : ["minute", 1];
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(Math.floor(minutes / size));
}

/** How long something took, in whole hours, or in minutes when it was less than one. */
export const lasted = (seconds: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "unit",
    unit: seconds >= 3600 ? "hour" : "minute",
    unitDisplay: "long",
  }).format(seconds >= 3600 ? Math.floor(seconds / 3600) : Math.max(1, Math.floor(seconds / 60)));

/** Hours of play, to a tenth. */
/** A calendar day in Chicago, given as 2026-12-31. Read at noon, so no hour's change moves it. */
export const chicagoDay = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "America/Chicago" }).format(
    new Date(day + "T18:00:00Z"),
  );
export const hoursOf = (seconds: number) => Math.round(seconds / 360) / 10;

/** The reasons a page can be reported and taken down for, as its reporter read them. Its owner reads the same ones back. */
/** Every reason a page can be reported for. */
export const pageReasons = (locale: string): Record<string, string> => ({
  ...pickProfileWords(locale).pageReport.reasons,
  other: pickStaffWords(locale).reasons.other,
});
/** The ones a page can be taken down for, which its owner is told. */
export function pageDownReasons(locale: string): Record<string, string> {
  const { reasons } = pickProfileWords(locale).takenDown;
  return Object.fromEntries(Object.entries(pageReasons(locale)).filter(([reason]) => Object.hasOwn(reasons, reason)));
}
export const choicesOf = (reasons: Record<string, string>) =>
  Object.entries(reasons).map(([value, title]) => ({ value, title }));

/** What the Owner's rooms say while a child safety case has no report. */
export const toReport = (
  { count, since, now }: { count: number; since: string; now: number },
  { childSafety, locale }: StaffWords,
) => childSafety.toReport(count, waited(since, now, locale));

/** A day in full, such as December 29, 2026. Ruken's days are Chicago's. A day with no hour is given its noon, which is the same day there. */
export const dayOf = (at: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "America/Chicago" }).format(
    new Date(/^\d{4}-\d\d-\d\d$/.test(at) ? at + "T18:00:00Z" : at),
  );

/**
 * How a part of Ruken is now. Nobody else does the AI's writing while it rests, and a post that nothing checks can still be reported.
 * A report and a new picture are both kept in our own data, so with `noData`, while that doesn't answer, it doesn't say that they work.
 */
export function serviceLine(name: string, state: ServiceState, up: StaffWords["setUp"]["up"], noData = false) {
  if (name === "writer" && state === "resting") return up.rests;
  if (state === "unchecked") return noData ? up.notOn : name === "looks" ? up.unlooked : up.unchecked;
  return name === "looks" && state === "down" ? (noData ? up.notWorking : up.noLook) : up[state];
}
/** What the AI costs and what a member paid are in US dollars, wherever staff are. */
export const dollars = (cents: number, locale: string) => makeFormat({ language: locale }).price(cents, "USD");

/** A day and a time in Chicago, such as December 23, 2026 at 5:15 PM CST. */
/** When something someone wrote about has to be down, or back up, by. */
export function dueLine(
  { kind, dueAt }: { kind: string; dueAt: string },
  now: number,
  locale: string,
  w: StaffWords["letters"],
) {
  const back = kind === "put-back";
  if (Date.parse(dueAt) < now) return back ? w.lateBack : w.late;
  return (back ? w.back : w.due)(momentOf(dueAt, locale));
}
export const momentOf = (at: string | Date, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: "America/Chicago",
  }).format(new Date(at));
/** The month an account was made in, such as December 2026. */
export const monthOf = (at: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "America/Chicago" }).format(new Date(at));

/** A time of day in Chicago, such as 1:50 PM CST. */
export const timeOf = (at: string | number, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Chicago",
    timeZoneName: "short",
  }).format(new Date(at));

/** The part of the day in Chicago, whose days are Ruken's. */
export function partOfDay(now: number): "morning" | "afternoon" | "evening" {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Chicago" }).format(now),
  );
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

export function visit(path: string) {
  location.assign(path);
}

/**
 * Back to the staff page before this one in the tab, or to `room` when there is none: the tab is new, or a page for members or
 * the staff sign-in came before. A browser that can't say what came before gets the room too.
 */
export function goBack(room: string) {
  const { navigation } = globalThis as { navigation?: Navigation },
    here = navigation?.currentEntry?.index ?? 0;
  const from = navigation?.entries()[here - 1]?.url,
    path = from ? new URL(from).pathname : "";
  if (path.startsWith("/staff/") && path !== "/staff/sign-in") history.back();
  else visit(room);
}

export type PostKind = "review" | "answer" | "talk" | "reply";
/** The short words on somebody's page: their name, the line about them, its address and each of their links. */
export type LabelKind = "name" | "line" | "handle" | "link";
/** The pictures on somebody's page. */
export type PictureKind = "photo" | "banner";
export type ReportedPost = {
  kind: PostKind;
  id: string;
  words: string | null;
  stars?: number | null;
  game: { name: string };
  writer: string;
  account: Account;
  version: string;
  own: Own;
  ai: AiView | null;
  title?: string;
  /** What our AI said when these words went up, before anyone reported them. */
  went: AiView | null;
  /** The person looking is the Owner. */
  owner: boolean;
  /** Staff can lock a post that could harm a child. */
  locks: boolean;
  /** Staff took it down, so there is nothing left to decide. While nobody can lock a post the Owner alone reads it, to report it. After that staff can still lock it. */
  down?: boolean;
  reports: {
    reason: "not_for_kids" | "hateful" | "scam" | "private_info" | "other";
    note: string | null;
    at: string;
  }[];
};
/** A post with nothing left to read: it was deleted after staff took it down, or it is locked and the Owner's alone. It says nothing of who wrote it. */
export type GonePost = Pick<ReportedPost, "kind" | "id" | "owner"> & { gone: "deleted" | "locked" };

/**
 * What the buttons beside it do: take a post down, which the Owner can still read then, nothing to one that is hidden, or take down what
 * nobody can read after that. A `link` is for nobody to open. The buttons beside `other` are about something else.
 */
export type Beside = "post" | "hidden" | "label" | "link" | "other";
const HARM = {
  post: ["openPost", "postOwner"],
  hidden: ["hiddenPost", "hiddenOwner"],
  label: ["openLabel", "labelOwner"],
  link: ["link", "linkOwner"],
  other: ["onlyTell", "onlyReport"],
} as const;
/** What to do about words that could harm a child while nobody can lock them. The Owner has nobody to tell. */
export const harmOfPost = (harm: StaffWords["held"]["harm"], { owner }: { owner: boolean }, beside: Beside = "post") =>
  harm[HARM[beside][owner ? 1 : 0]];
/** Where a post opens, also once staff took it down: for the Owner alone while nobody can lock one. That of a private message tells which one it is, and opens only while it is up and reported. */
export const postAddress = ({ kind, id }: { kind: PostKind | "message"; id: string }) =>
  "/staff/reports/" + (kind === "message" ? "help/" : `post/${kind}/`) + id;
