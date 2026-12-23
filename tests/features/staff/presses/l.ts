import type { PressRow } from "./row.ts";

/** Unit L. The refund rule. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/accounts/[id=id]/refund", lines: { "refund.done": "refund", "refund.ask": "refund" } },
];
