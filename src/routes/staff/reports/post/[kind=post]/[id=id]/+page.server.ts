import type { PageServerLoad } from "./$types";
import { staffLoad, reportedPost } from "../../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "reports", access => reportedPost(access, event.params.kind, event.params.id)),
});
