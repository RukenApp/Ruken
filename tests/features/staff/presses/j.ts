import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit J. The Desk, the Owner room and Set up. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/ai/ask", lines: { "ai.ask": "every_job" }, state: NOT_BUILT },
  { press: "PUT /api/staff/switches/[name]", state: NOT_BUILT, lines: {
    "switch.off": "set_up", "switch.on": "set_up",
  } },
  { press: "PUT /api/staff/owner/away", lines: { "owner.away": "owner" }, state: NOT_BUILT },
];
