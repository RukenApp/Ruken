import type { PressRow } from "./row.ts";

/** Unit J. The Desk, the Owner room and Set up. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/ai/ask", lines: { "ai.ask": "every_job" } },
  {
    press: "PUT /api/staff/switches/[name]",
    lines: { "switch.off": "set_up", "switch.on": "set_up", "ask.make": "set_up" },
  },
  { press: "PUT /api/staff/ai/switches/[name]", lines: { "switch.off": "owner", "switch.on": "owner" } },
  { press: "PUT /api/staff/owner/invites", lines: { "owner.invite": "owner", "owner.let_in": "owner" } },
  { press: "PUT /api/staff/letters/[id=id]", lines: { "letter.answer": "letters" } },
  { press: "PUT /api/staff/owner/away", lines: { "owner.away": "owner" } },
];
