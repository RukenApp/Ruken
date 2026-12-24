import type { PressRow } from "./row.ts";

/** Unit I. The staff AI: its spot checks, its limit, and starting it again. */
export const presses: PressRow[] = [
  { press: "PUT /api/staff/ai/spot/[id=id]", lines: { "ai.spot_check": "spot_checks" } },
  { press: "POST /api/staff/ai/limit", lines: { "ask.make": "set_up" } },
  { press: "PUT /api/staff/ai/limit", lines: { "ai.limit": "owner" } },
  { press: "POST /api/staff/ai/again", lines: { "ai.again": "owner" } },
];
