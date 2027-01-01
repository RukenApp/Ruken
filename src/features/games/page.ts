import type { Component } from "svelte";
import { offNow } from "../../lib/hidden.ts";
import type { Viewer } from "../accounts/accounts.browser.ts";

export type Age = "age_3" | "age_7" | "age_12" | "age_16" | "age_18";
export type Mark = "sex_or_nudity" | "gore" | "drugs" | "none";
export type Gate = "start" | "waiting" | "passed" | "failed" | "unavailable" | "many";
export type Media = {
  kind: "video" | "picture";
  label: string;
  src: string;
  poster: string;
  length?: string;
  folder?: string;
  ladder?: number[];
};
/** What has its own note when our AI translated it: an update by its place, and all the achievements together. */
export type TranslatedPart = "about" | "achievements" | number;
/** What stands under those words. It comes only with a page for somebody who reads another language. */
export type NoteKind = Component<{ game: GamePage; part: TranslatedPart; of?: string }>;
export interface GamePage {
  state: "ready";
  look?: import("../../lib/ui/PageColours.svelte").PageLook | null;
  banner?: string | null;
  slug: string;
  name: string;
  maker: string;
  /** Left out unless their page is listed and they are grown up, as everywhere else. */
  makerPhoto?: string | null;
  /** The game's one line, when it isn't already what About says. */
  line?: string | null;
  about: string;
  /** The language it is in, when its maker added this person's: "fr". English says nothing. */
  aboutIn?: string;
  /** The English, when our AI wrote what it says here and nobody looked at that. */
  aboutWas?: string;
  age: Age;
  marks: Mark[];
  /** Why it has that age: what its maker said is in it, then what they added in their own words. */
  why: string[];
  tags: string[];
  controls: string[];
  /** What else its maker said about it, like flashing lights. */
  also: string[];
  players: string[];
  languages: string[];
  released: Date | null;
  bytes: number;
  week: number | string | null;
  signedIn: boolean;
  needsCheck: boolean;
  /** The versions this person can pick beside the one for everyone. */
  versions: { code: string; name: string; line: string }[];
  media: Media[];
  updates: {
    title: string;
    body: string;
    date: Date;
    picture: string | null;
    in?: string;
    was?: { title: string; body: string };
  }[];
  achievements: {
    title: string | null;
    description: string | null;
    earned: boolean;
    retired: boolean;
    /** Only who earned it sees what it says. */
    secret?: true;
    percent: Rarity;
    in?: string;
    was?: { title: string | null; description: string | null };
  }[];
  more: { name: string; slug: string; poster: string | null }[];
}

export type GameScreen =
  | GamePage
  | { state: "gone"; name: string; maker: string; removed: boolean }
  | { state: "loading" | "offline" | "missing" };

/** The ages of the games someone may see. While 18+ games are held back, nobody sees one. */
export function visibleAges(viewer: Pick<Viewer, "ageBand"> | null): Age[] {
  const ages: Age[] = ["age_3", "age_7", "age_12"];
  if (viewer?.ageBand !== "under16") ages.push("age_16");
  if (viewer?.ageBand === "adult" && !offNow("adults")) ages.push("age_18");
  return ages;
}

/** The percent of a game's players who have an achievement. "few" stands for fewer than 10 of them, since a percent of 50
    players or more would give away how many they are. It is null while the game has too few players for a number to mean much. */
type Rarity = number | "few" | null;
export const percentOf = (earned: number, players: number): Rarity =>
  players < 50 ? null : earned < 10 ? "few" : Math.min(100, Math.round((earned * 100) / players));

export function achievement(
  row: { hidden: boolean; retired: boolean; title: string; description: string },
  earned: boolean,
  count: number,
  players: number,
) {
  const hide = row.hidden && !earned;
  return {
    earned,
    retired: row.retired,
    ...(row.hidden && { secret: true as const }),
    title: hide ? null : row.title,
    description: hide ? null : row.description,
    percent: percentOf(count, players),
  };
}

export function duration(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return String(Math.floor(seconds / 60)) + ":" + String(seconds % 60).padStart(2, "0");
}

/** The size of all a game's files. `long` is for a screen reader: "88 megabytes". */
export function gameSize(
  bytes: number,
  locale: string,
  under: (size: string) => string,
  unitDisplay: "short" | "long",
) {
  const megabytes = bytes / 1_000_000;
  const size = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    unitDisplay,
    maximumFractionDigits: 0,
  }).format(Math.max(1, megabytes));
  return megabytes < 1 ? under(size) : size;
}

/** What Home says about a game beyond its clip and its line. */
export interface GameGlance {
  controls: string[];
  pictures: { src: string; alt: string }[];
}
