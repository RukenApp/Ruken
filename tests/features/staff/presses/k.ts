import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit K. The team, a first week and How we do it. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/people", lines: { "staff.add": "staff_room" }, state: NOT_BUILT },
  { press: "PUT /api/staff/people/[id=id]", state: NOT_BUILT, lines: {
    "staff.job": "staff_room", "staff.tick": "staff_room", "staff.reset": "staff_room", "staff.pause": "staff_room",
    "staff.let_back": "staff_room", "staff.alone": "staff_room", "staff.end": "staff_room",
  } },
  { press: "PUT /api/staff/look-over/[id=id]", lines: { "staff.look_over": "staff_room" }, state: NOT_BUILT },
  { press: "POST /api/staff/practice", lines: { "practice.call": "self" }, state: NOT_BUILT },
  { press: "PUT /api/staff/how/[page]", state: NOT_BUILT, lines: {
    "how.edit": "handbook", "how.take": "handbook", "how.leave": "handbook",
  } },
];
