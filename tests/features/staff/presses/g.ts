import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit G. Look up and the account page. */
export const presses: PressRow[] = [
  // A phone number writes one of these, found or not. A name or an address shows nothing personal, and writes none.
  { press: "POST /api/staff/find", lines: { "account.open": "look_up", "account.miss": "look_up" } },
  { press: "POST /api/staff/accounts/[id=id]/details", lines: { "account.details": "look_up" }, state: NOT_BUILT },
  { press: "POST /api/staff/notes", lines: { "account.note": "look_up" }, state: NOT_BUILT },
];
