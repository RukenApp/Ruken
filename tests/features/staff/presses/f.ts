import { NOT_BUILT, type PressRow } from "./row.ts";

/**
 * Unit F. Strikes, suspensions, bans and look again. An ask and its answers take the powers of its kind, and a yes writes its
 * kind's own line. An appeal takes the power of its subject's room.
 */
export const presses: PressRow[] = [
  { press: "POST /api/staff/accounts/[id=id]/standing", lines: {
    "account.strike": "reports", "account.hold": "reports", "account.lift": "lift",
  } },
  { press: "POST /api/staff/asks", lines: { "ask.make": "ban_ask" } },
  { press: "PUT /api/staff/asks/[id=id]", byKind: true, lines: { "account.ban": "ban_yes", "ask.refuse": "ban_yes", "ask.take_back": "ban_ask" } },
  { press: "PUT /api/staff/appeals/[id=id]", state: NOT_BUILT, lines: {
    "appeal.change": "subject_room", "appeal.keep": "subject_room",
  } },
];
