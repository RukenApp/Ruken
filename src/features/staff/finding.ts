// What the staff AI said about one case, as staff read it: how sure in words, and where that puts it in a list (staff spec,
// section 6.2).

type Verdict = "fine" | "no" | "unsure";
/** `saw` is a short code, or nothing. */
export type Said = { verdict: Verdict; sure: number; saw: string };
export type Sureness = "sure" | "fairly" | "unsure";

/** What a case shows. `none`: the AI hasn't looked yet. `off` and `limit`: it is resting, so it won't. */
export type AiView = { state: "none" | "off" | "limit" } | { state: Sureness; verdict: Verdict; saw: string };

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

// One nobody and nothing has looked at could be anything, so it goes before one that looks fine.
const ORDER = ["serious", "look", "lookOver", undefined, "fine"] as const;
/** Which line says how a list is sorted. A list the AI saw none of keeps its own order. */
export const sortedBy = (rows: { seen?: Seen }[]) =>
  !rows.some(({ seen }) => seen) ? "plain" : rows.every(({ seen }) => seen) ? "sorted" : "some";

/** The most serious first. Two alike keep the order they came in. */
export const bySeen = <T extends { seen?: Seen }>(rows: T[]) => rows.toSorted((a, b) => ORDER.indexOf(a.seen) - ORDER.indexOf(b.seen));
