import type { PageServerLoad } from "./$types";
import { holdsRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_hold", access => holdsRoom(access)),
});
