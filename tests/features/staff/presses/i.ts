import type { PressRow } from "./row.ts";

/** Unit I. The staff AI: its spot checks and its limit. */
export const presses: PressRow[] = [
  { press: "PUT /api/staff/ai/spot/[id=id]", lines: { "ai.spot_check": "spot_checks" } },
  { press: "POST /api/staff/ai/limit", lines: { "ask.make": "set_up" } },
  { press: "PUT /api/staff/ai/limit", lines: { "ai.limit": "owner" } },
];
