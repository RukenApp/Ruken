import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit G. Look up and the account page. */
export const presses: PressRow[] = [
  // Only a phone number that finds someone writes the line. A name or an address shows nothing personal.
  { press: "POST /api/staff/find", lines: { "account.open": "look_up" } },
  { press: "POST /api/staff/accounts/[id=id]/details", lines: { "account.details": "look_up" }, state: NOT_BUILT },
  { press: "POST /api/staff/notes", lines: { "account.note": "look_up" }, state: NOT_BUILT },
];
