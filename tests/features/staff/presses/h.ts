import type { PressRow } from "./row.ts";

/** Unit H. Pictures, banners and links checked first. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/held/[id=id]", lines: {
    "held.show": "reports", "held.keep_out": "reports",
    "held.keep_hidden": "reports", "held.put_back": "reports",
  } },
];
