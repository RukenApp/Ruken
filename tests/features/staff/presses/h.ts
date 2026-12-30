import type { PressRow } from "./row.ts";

/** Unit H. Pictures, banners and links checked first. */
export const presses: PressRow[] = [
  {
    press: "POST /api/staff/held/[id=id]",
    lines: {
      "held.show": "reports",
      "held.keep_out": "reports",
      "child_safety.lock": "reports",
      "held.keep_hidden": "reports",
      "held.put_back": "reports",
      "held.seen": "reports",
      "report.post.leave_up": "reports",
      "report.post.take_down": "reports",
      "held.care_write": "reports",
      "held.care_leave": "reports",
      "account.details": "reports",
    },
  },
  { press: "POST /api/staff/child-safety", lines: { "child_safety.lock": "reports" } },
  {
    press: "POST /api/staff/child-safety/[id=id]",
    lines: {
      "child_safety.show": "owner",
      "child_safety.report": "owner",
      "child_safety.not_harm": "owner",
    },
  },
];
