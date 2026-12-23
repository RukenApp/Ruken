import type { PressRow } from "./row.ts";

/** Unit L. The refund rule. The yes to an ask for one is a line of the asks' own row, in f.ts. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/accounts/[id=id]/refund", lines: { "refund.done": "refund", "refund.ask": "refund" } },
];
