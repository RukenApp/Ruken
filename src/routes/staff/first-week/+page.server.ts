import type { PageServerLoad } from "./$types";
import { staffLoad, weekRoom } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "every_job", access => weekRoom(access, access.userId)),
});
