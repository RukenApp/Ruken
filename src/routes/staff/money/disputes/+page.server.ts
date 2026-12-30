import type { PageServerLoad } from "./$types";
import { disputesRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access => disputesRoom(access, event.locals.root)),
});
