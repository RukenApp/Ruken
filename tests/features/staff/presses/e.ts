import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit E. Reports on pages and people. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/reports/page/[handle]", state: NOT_BUILT, lines: {
    "report.page.leave_up": "reports", "report.page.take_down": "reports",
  } },
];
