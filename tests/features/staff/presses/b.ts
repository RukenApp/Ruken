import { NOT_BUILT, type PressRow } from "./row.ts";

/** Unit B. The door. These come before any power: nobody has a staff session yet, or they are ending it. */
export const presses: PressRow[] = [
  { press: "POST /staff/sign-in?/sign-in", state: NOT_BUILT, lines: {
    sign_in: "none", "sign_in.wrong_code": "none", "sign_in.locked": "none",
  } },
  { press: "POST /staff/sign-in?/set-up", lines: { "sign_in.set_up": "none" }, state: NOT_BUILT },
  { press: "POST /staff/sign-in?/lost-phone", lines: { "sign_in.lost_phone": "none" }, state: NOT_BUILT },
  { press: "POST /staff/sign-in?/sign-out", lines: { "sign_in.sign_out": "none" }, state: NOT_BUILT },
];
