import type { PageServerLoad } from "./$types";
import { ownerRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "owner", access => ownerRoom(access, event.locals.root)),
});
