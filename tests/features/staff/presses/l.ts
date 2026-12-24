import type { PressRow } from "./row.ts";

/**
 * Unit L. The refund rule. The yes to an ask for one is a line of the asks' own row, in f.ts. Two more lines need more than one
 * press, so tests/features/staff/refund.pg.ts holds them: `refund.also`, for finishing someone else's, and this press's own
 * `refund.refused`, as the fake refuses only a payment it doesn't show.
 */
export const presses: PressRow[] = [
  { press: "POST /api/staff/accounts/[id=id]/refund", lines: { "refund.done": "refund", "refund.ask": "refund" } },
];
