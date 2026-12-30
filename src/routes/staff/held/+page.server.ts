import type { PageServerLoad } from "./$types";
import { heldQueue, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  fullBleed: true,
  menu: false,
  topRow: false,
  view: await staffLoad(event, "reports", access => heldQueue(access, event.url)),
});
