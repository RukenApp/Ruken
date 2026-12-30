import type { PressRow } from "./row.ts";

/** Unit D. The presses that were here before Slice 8, and saving the record as a file. d.drives.ts makes each one. */
export const presses: PressRow[] = [
  {
    press: "POST /api/staff/games/[slug]",
    lines: {
      "game.look": "to_check",
      "game.let_in": "to_check",
      "game.send_back": "to_check",
      "game.take_down": "to_check",
    },
  },
  {
    press: "POST /api/staff/reports/[slug]",
    lines: {
      "report.game.leave_up": "reports",
      "report.game.take_down": "reports",
    },
  },
  {
    press: "POST /api/staff/posts/[kind=post]/[id=id]",
    lines: {
      "report.post.leave_up": "reports",
      "report.post.take_down": "reports",
    },
  },
  {
    press: "POST /api/staff/help/[message=id]",
    lines: {
      "report.message.leave_up": "reports",
      "report.message.take_down": "reports",
    },
  },
  { press: "POST /api/staff/record", lines: { "record.save": "every_job" } },
];
