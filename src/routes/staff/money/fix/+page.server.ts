import type { PageServerLoad } from "./$types";
import { fixRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access => fixRoom(access, event.locals.root)),
});
