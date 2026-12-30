import type { PageServerLoad } from "./$types";
import { setUpRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "set_up", access => setUpRoom(access, event.locals.root)),
});
