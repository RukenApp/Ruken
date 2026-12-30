import type { PageServerLoad } from "./$types";
import { personRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "staff_room", access => personRoom(access, event.params.id)),
});
