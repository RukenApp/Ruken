import type { PageServerLoad } from "./$types";
import { staffLoad, weekRoom } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "staff_room", access => weekRoom(access, event.params.id)),
});
