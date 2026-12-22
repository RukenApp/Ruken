import { NOT_BUILT, type PressRow } from "./row.ts";

/**
 * Unit F. Strikes, suspensions, bans and look again. An ask takes the power of its kind, and an appeal the power of its
 * subject's room.
 */
export const presses: PressRow[] = [
  { press: "POST /api/staff/accounts/[id=id]/standing", state: NOT_BUILT, lines: {
    "account.strike": "reports", "account.hold": "reports", "account.lift": "lift",
  } },
  { press: "POST /api/staff/asks", lines: { "ask.make": "ask_kind" }, state: NOT_BUILT },
  { press: "PUT /api/staff/asks/[id=id]", state: NOT_BUILT, lines: {
    "ask.approve": "ask_kind", "ask.refuse": "ask_kind", "ask.take_back": "ask_kind",
  } },
  { press: "PUT /api/staff/appeals/[id=id]", state: NOT_BUILT, lines: {
    "appeal.change": "subject_room", "appeal.keep": "subject_room",
  } },
];
