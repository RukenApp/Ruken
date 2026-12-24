import type { PageServerLoad } from "./$types";
import { reportedCreator, staffLoad } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "reports", access => reportedCreator(access, event.locals, event.params.post)),
});
