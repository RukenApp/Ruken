import type { PressRow } from "./row.ts";

/** What Slice 9 sells, on the staff's side. store.drives.ts makes each one. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/games/[slug]/store", lines: { "game.store_off": "reports", "game.store_on": "reports" } },
];
