import type { Viewer } from "../accounts/accounts.browser.ts";

export type ListAge = Viewer["ageBand"] | null;

// Shared by the ranker's candidates, direct clip links and Search (including maker matches).
export function canList(rating: string, band: ListAge): boolean {
  return rating !== "age_18" && rating !== "eighteen" && !(band === "under16" && rating === "age_16");
}
