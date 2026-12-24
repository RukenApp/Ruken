import type { PressRow } from "./row.ts";

/** What Slice 9 sells, checked by staff. store.drives.ts makes each one. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/listings/[listing=id]", lines: { "listing.look": "to_check", "game.look": "to_check", "listing.accept": "to_check", "listing.send_back": "to_check" } },
];
