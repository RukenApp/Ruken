// What the page of what a team did is given. A file of its own, as did.ts reads the database.
import type { HistoryRow } from "../../games/games.browser.ts";
import type { Act } from "../../studios/studios.browser.ts";

export type DidRow = { at: Date } & ({ act: Act; change: null } | { act: null; change: HistoryRow });
export interface DidList {
  rows: DidRow[];
  /** Where the next ones start, or null at the end. */
  more: string | null;
}
