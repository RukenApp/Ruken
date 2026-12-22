import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit H. Pictures, banners and links checked first. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/held/[id=id]", state: NOT_BUILT, lines: {
    "held.show": "reports", "held.keep_out": "reports",
  } },
];
