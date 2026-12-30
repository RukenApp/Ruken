import type { PressRow } from "./row.ts";

/** Unit K. The team, a first week and How we do it. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/people", lines: { "staff.add": "staff_room" } },
  {
    press: "PUT /api/staff/people/[id=id]",
    lines: {
      "staff.job": "staff_room",
      "staff.tick": "staff_room",
      "staff.untick": "staff_room",
      "staff.reset": "staff_room",
      "staff.pause": "staff_room",
      "staff.let_back": "staff_room",
      "staff.alone": "staff_room",
      "staff.end": "staff_room",
      "staff.put_back": "staff_room",
    },
  },
  { press: "PUT /api/staff/look-over/[id=id]", lines: { "staff.look_over": "staff_room" } },
  { press: "POST /api/staff/practice", lines: { "practice.call": "every_job" } },
  { press: "PUT /api/staff/how/[page]", lines: { "how.edit": "handbook", "how.take": "owner", "how.leave": "owner" } },
];
