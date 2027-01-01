import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import reasons from "./library/listing-reasons.json" with { type: "json" };
import { noteProblem, sentBackSays, SOMETHING_ELSE, type SendBackReason } from "./send-back.ts";

// An extra, an achievement, a language of a game's page or a version players pick (an edition) that a maker sent for a check (spec slice 9, section 6.3). Either answer works at once.

export type ListingKind = "extra" | "achievement" | "language" | "edition";
/** What a person at Ruken answers. `version` is the one they looked at. */
export type ListingCall = { version: number } & (
  { decision: "accepted" } | { decision: "sent_back"; reasons: string[]; note?: string | null }
);

/** One that waits, for the queue. A change is beside one that is already out. */
export interface WaitingListing {
  id: string;
  kind: ListingKind;
  name: string;
  change: boolean;
  version: number;
  game: { slug: string; name: string };
  maker: string;
  since: string;
}

/** What players read of an extra. `lastDay` is a day in Chicago, such as 2027-03-31. */
export interface ListedExtra {
  kind: "keep" | "pass";
  name: string;
  says: string;
  priceCents: number;
  picture: string | null;
  lastDay: string | null;
}
/** What players read of an achievement. */
export interface ListedAchievement {
  name: string;
  how: string;
  secret: boolean;
}
/** What players will read of a game in one language: each line that is new to them beside its English, and what they read there now. */
export interface ListedLanguage {
  name: string;
  lines: { from: string; to: string; was: string | null }[];
}
/** Every language of one game that waits, the oldest first, for a checker who reads them together. Each is still answered by itself. */
export interface LanguagesToCheck {
  game: { slug: string; name: string };
  maker: string;
  languages: (ListedLanguage & { id: string; code: string; version: number })[];
}
/** What players read of a version they can pick, and who it is for. */
export interface ListedEdition {
  name: string;
  says: string;
  age: string;
}
/** What a checker reads about the files of one: how big they are, what a machine found in them, and which are new. */
export interface EditionFiles {
  from: string;
  bytes: number;
  flags: string[] | null;
  outside: string[];
  unlisted: string[];
  fresh: boolean;
  /** What its maker said is in it. */ content: string;
}
/**
 * One that waits, with what its checker needs to answer. `out` is the one players have now, when this is a change to it, and `off`
 * says its maker took that one out of the store. `plays` is the version of the game its checker plays, and `stop` why it can't be
 * accepted, only sent back. Nobody plays a language: its checker reads it.
 */
export type ListingToCheck = {
  id: string;
  code: string;
  version: number;
  game: { slug: string; name: string };
  maker: string;
  plays: "live" | "waiting" | null;
  stop: "over" | "no_game" | null;
} & (
  | { kind: "extra"; asked: ListedExtra; out: ListedExtra | null; off: boolean }
  | { kind: "achievement"; asked: ListedAchievement; out: ListedAchievement | null; off: false }
  | { kind: "language"; asked: ListedLanguage; out: Pick<ListedLanguage, "name"> | null; off: false }
  | { kind: "edition"; asked: ListedEdition; out: ListedEdition | null; off: false; files: EditionFiles }
);

/** The reasons to send one back, in the order staff see them, always ending with Something else, as a game's do. */
export function listingReasons(kind: ListingKind): Omit<SendBackReason, "part">[] {
  return [
    ...reasons
      .filter(({ kinds }) => kinds.includes(kind))
      .map(({ kinds: [first], code, staff }) => ({
        code,
        staff,
        maker: sentBackSays("listing", first!, code),
        asks: false,
      })),
    { code: SOMETHING_ELSE, staff: pickMakerWords("en").checks.other, maker: "", asks: true },
  ];
}

/** What its maker reads about one that was sent back: each reason's own words, with the game's name in them, then staff's line. */
export function listingWhy(kind: ListingKind, reasons: readonly string[], note: string | null, gameName: string) {
  const own = listingReasons(kind)
    .filter(({ code }) => reasons.includes(code))
    .map(({ maker }) => maker.replaceAll("{name}", () => gameName));
  return [...own, note].filter(Boolean).join(" ");
}

/** Why it can't be sent back like this. Something else needs staff's own line, and any other reason can have one. */
export function sendBackProblem(kind: ListingKind, picked: readonly string[], note?: string | null) {
  const chosen = listingReasons(kind).filter(({ code }) => picked.includes(code));
  if (!chosen.length || chosen.length !== picked.length) return pickSellingWords("en").check.reason;
  if (chosen.some(({ asks }) => asks) || note?.trim()) return noteProblem(note ?? "");
}
