// What the staff AI said about one case, as staff read it: how sure in words, and where that puts it in a list (staff spec,
// section 6.2).

import { OBVIOUS_NOES } from "../checks/checks.browser.ts";

type Verdict = "fine" | "no" | "unsure";
/** `saw` is a short code, or nothing. */
export type Said = { verdict: Verdict; sure: number; saw: string };
export type Sureness = "sure" | "fairly" | "unsure";

/** Why the staff AI answers nothing: no service, this month's limit, today's share of it, or a call that cost too much. */
export type Rest = "off" | "limit" | "day" | "over";
/** What a case shows. `none`: the AI hasn't looked yet. While it rests, it won't. */
export type AiView = { state: "none" | Rest } | { state: Sureness; verdict: Verdict; saw: string };

/** Where a case stands in a list. The keys are the words' own. One the AI hasn't looked at has none. */
export type Seen = "serious" | "look" | "lookOver" | "fine";

export function surenessOf({ verdict, sure }: Said): Sureness {
  return verdict === "unsure" || sure < 60 ? "unsure" : sure < 90 ? "fairly" : "sure";
}
export const viewOf = (said: Said): AiView => ({ state: surenessOf(said), verdict: said.verdict, saw: said.saw });

export function seenAs(said: Said): Seen {
  const sureness = surenessOf(said);
  if (sureness === "unsure") return "lookOver";
  return said.verdict === "fine" ? "fine" : sureness === "sure" ? "serious" : "look";
}

/**
 * Which button a person's call on a post opens with, or null when they are alike. What it said after a report goes before what it said when
 * the post went up. One it is sure about decides, and `Leave it up` never stands out over a no it was sure of. With no answer neither does.
 */
export function leadOf(ai: AiView | null, went: AiView | null = null): "down" | "leave" | null {
  const last = ai && "verdict" in ai ? ai : went,
    no = (view: AiView | null) => !!view && "verdict" in view && view.state === "sure" && view.verdict === "no";
  if (!last || !("verdict" in last)) return null;
  return no(last) ? "down" : last.state !== "sure" || no(went) ? null : "leave";
}

/** How sure the AI has to be before it does anything alone (staff spec, section 6.3). */
export const ALONE_AT = 95;
export const REPORT_REASONS = ["not_for_kids", "hateful", "scam", "private_info", "other"] as const;
/** The reason the AI hides a reported post for, or null when it may not. It gives the code it saw, or `other`. */
export const hidesFor = (purpose: string, { verdict, sure, saw }: Said) =>
  purpose !== "post" || verdict !== "no" || sure < ALONE_AT
    ? null
    : (REPORT_REASONS.find(reason => reason === saw) ?? "other");

/** The reason the AI sends a game back for by itself, or null when a person has to say (staff spec, section 6.3.1). */
export const turnsDownFor = (purpose: string, { verdict, sure, saw }: Said) =>
  purpose !== "game" || verdict !== "no" || sure < ALONE_AT
    ? null
    : (OBVIOUS_NOES.find(reason => reason === saw) ?? null);

// One nobody and nothing has looked at could be anything, so it goes before one that looks fine.
const ORDER = ["serious", "look", "lookOver", undefined, "fine"] as const;
/** Which line says how a list is sorted. A list the AI saw none of keeps its own order. */
export const sortedBy = (rows: { seen?: Seen }[]) =>
  !rows.some(({ seen }) => seen) ? "plain" : rows.every(({ seen }) => seen) ? "sorted" : "some";

/** The most serious first. Two alike keep the order they came in. */
export const bySeen = <T extends { seen?: Seen }>(rows: T[]) =>
  rows.toSorted((a, b) => ORDER.indexOf(a.seen) - ORDER.indexOf(b.seen));
