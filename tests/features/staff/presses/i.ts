import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit I. The staff AI: its spot checks and its limit. */
export const presses: PressRow[] = [
  { press: "PUT /api/staff/ai/spot/[id=id]", lines: { "ai.spot_check": "spot_checks" }, state: NOT_BUILT },
  { press: "PUT /api/staff/ai/limit", lines: { "ai.limit": "owner" }, state: NOT_BUILT },
];
