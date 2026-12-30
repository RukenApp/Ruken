import type { Part as GamePart } from "../games/games.browser.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSentBackWords } from "../../lib/words/sentback/index.ts";
import reasons from "./library/send-back-reasons.json" with { type: "json" };
import { together } from "../../lib/words/together.ts";

const words = inAsked(language => pickMakerWords(language).checks);

// Staff send a game back part by part, each with a reason from a short list (spec 11.2). The words staff choose from
// are in library/send-back-reasons.json, and the ones the maker reads, in their own language, in src/lib/words/sentback/.

/** What the maker reads for one reason, by the first part or kind it is for. {name} stands for the game's name. */
export function sentBackSays(of: "game" | "listing", about: string, code: string): string {
  const all: Record<string, Record<string, string | ((name: string) => string)>> = pickSentBackWords(asked())[of],
    say = all[about]?.[code] ?? "";
  return typeof say === "string" ? say : say("{name}");
}

/** The code of the one reason every part has: staff write their own line, and the maker reads that line. */
export const SOMETHING_ELSE = "something_else";

export interface SendBackReason {
  part: GamePart;
  code: string;
  /** What staff read and choose. */
  staff: string;
  /** What the maker reads; {name} stands for the game's name. For something_else it is empty: the maker reads staff's line. */
  maker: string;
  /** Whether staff must write a line too. The maker reads it after the reason's own words. */
  asks: boolean;
}

/** The reasons a part can be sent back for, in the order staff see them, always ending with Something else. */
export function reasonsFor(part: GamePart): SendBackReason[] {
  const own = reasons
    .filter(reason => reason.parts.includes(part))
    .map(reason => ({
      part,
      code: reason.code,
      staff: reason.staff,
      maker: sentBackSays("game", reason.parts[0]!, reason.code),
      asks: !!reason.asks,
    }));
  return [...own, { part, code: SOMETHING_ELSE, staff: words.other, maker: "", asks: true }];
}

/** Whether `code` is one of the reasons offered for `part`. */
export function isReasonFor(part: GamePart, code: string): boolean {
  return reasonsFor(part).some(reason => reason.code === code);
}

/** Whether staff must write a line of their own with this reason. */
export function asksForNote(part: GamePart, code: string): boolean {
  return reasonsFor(part).some(reason => reason.code === code && reason.asks);
}

/** What the maker reads on the card: the reason's own words with {name} filled in, then staff's line where it asks for one. */
export function makerWords(part: GamePart, code: string, note: string | null, gameName: string): string {
  const reason = reasonsFor(part).find(one => one.code === code);
  const own = (reason?.maker ?? "").replaceAll("{name}", () => gameName);
  return together(own, reason?.asks && note);
}

/** The heading of a card for a part sent back: "Name: Floor Fifty", "Upright video". */
export function partTitle(part: GamePart, gameName: string): string {
  return part === "name" ? words.name(gameName) : words.parts[part][0];
}

export function partNoun(part: GamePart) {
  return words.parts[part][1];
}

/** The reasons a game's files can be sent back for that the staff AI may give by itself. A person gives every other one. */
export const OBVIOUS_NOES = ["wont_start", "breaks", "past_limit", "pornography", "gambling", "ads"] as const;
export type ObviousNo = (typeof OBVIOUS_NOES)[number];

export const GAME_PARTS = Object.keys(words.parts) as GamePart[];
export interface Fix {
  part: GamePart;
  reason: string;
  note?: string | null;
}

/** The most letters staff can write about one part. */
export const NOTE_LETTERS = 500;

export function noteProblem(note: string) {
  // It runs in the browser too, where an older one has no `isWellFormed()`.
  if (!note.trim() || note.includes("\0") || /\p{Surrogate}/u.test(note)) return words.missingNote;
  if ([...note.trim()].length > NOTE_LETTERS) return words.long;
}

/** The most letters the why of a line in the record can be. */
const WHY_LETTERS = 500;
/**
 * What staff typed about the parts they send back, each with the part it is about, as the record keeps it. `blot` takes out
 * what is personal, before anything is cut: half a phone number is no longer known as one. When it is too long for one line,
 * each part keeps an equal share.
 */
export function typedReasons(parts: Fix[], blot: (note: string) => string): string | undefined {
  const typed = parts.flatMap(({ part, reason, note }) =>
    note?.trim() && asksForNote(part, reason) ? [[...`${words.parts[part][0]}: ${blot(note.trim())}`]] : [],
  );
  const whole = typed.map(letters => letters.join("")).join(" "),
    share = Math.floor((WHY_LETTERS + 1) / typed.length) - 1;
  return [...whole].length <= WHY_LETTERS
    ? whole || undefined
    : typed
        .map(letters => (letters.length > share ? letters.slice(0, share - 1).join("") + "…" : letters.join("")))
        .join(" ");
}

export function partsProblem(parts: Fix[]) {
  if (!parts.length) return words.tick;
  const chosen = new Set<GamePart>();
  for (const { part, reason, note } of parts) {
    if (chosen.has(part) || !GAME_PARTS.includes(part) || !isReasonFor(part, reason)) return words.reason;
    chosen.add(part);
    if (asksForNote(part, reason) || note?.trim()) {
      const problem = noteProblem(note ?? "");
      if (problem) return problem;
    }
  }
}
