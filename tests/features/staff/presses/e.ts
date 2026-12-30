import type { PressRow } from "./row.ts";

/** Unit E. Reports on pages and people. */
export const presses: PressRow[] = [
  {
    press: "PUT /api/staff/creators/posts/[post=id]",
    lines: {
      "report.leave_up": "reports",
      "report.take_down": "reports",
      "report.put_back": "reports",
      "streams.on": "reports",
      "child_safety.lock": "reports",
    },
  },
  { press: "POST /api/staff/reports", lines: { "report.take": "reports" } },
  {
    press: "POST /api/staff/reports/page/[handle]",
    lines: {
      "report.page.leave_up": "reports",
      "report.page.take_down": "reports",
    },
  },
];
