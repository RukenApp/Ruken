import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import reasons from "./library/listing-reasons.json" with { type: "json" };
import { noteProblem, SOMETHING_ELSE, type SendBackReason } from "./send-back.ts";

// An extra or an achievement that a maker sent for a check (spec slice 9, section 6.3). Either answer works at once.

export type ListingKind = "extra" | "achievement";
/** What a person at Ruken answers. `version` is the one they looked at. */
export type ListingCall = { version: number } & ({ decision: "accepted" } | { decision: "sent_back"; reasons: string[]; note?: string | null });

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

/** The reasons to send one back, in the order staff see them, always ending with Something else, as a game's do. */
export function listingReasons(kind: ListingKind): Omit<SendBackReason, "part">[] {
  return [...reasons.filter(({ kinds }) => kinds.includes(kind)).map(({ code, staff, maker }) => ({ code, staff, maker, asks: false })),
    { code: SOMETHING_ELSE, staff: pickMakerWords("en").checks.other, maker: "", asks: true }];
}

/** What its maker reads about one that was sent back: each reason's own words, with the game's name in them, then staff's line. */
export function listingWhy(kind: ListingKind, reasons: readonly string[], note: string | null, gameName: string) {
  const own = listingReasons(kind).filter(({ code }) => reasons.includes(code)).map(({ maker }) => maker.replaceAll("{name}", () => gameName));
  return [...own, note].filter(Boolean).join(" ");
}

/** Why it can't be sent back like this. Something else needs staff's own line, and any other reason can have one. */
export function sendBackProblem(kind: ListingKind, picked: readonly string[], note?: string | null) {
  const chosen = listingReasons(kind).filter(({ code }) => picked.includes(code));
  if (!chosen.length || chosen.length !== picked.length) return pickSellingWords("en").check.reason;
  if (chosen.some(({ asks }) => asks) || note?.trim()) return noteProblem(note ?? "");
}
