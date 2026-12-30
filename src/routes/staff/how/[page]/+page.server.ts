import type { PageServerLoad } from "./$types";
import { howRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "every_job", access => howRoom(access, event.params.page)),
});
