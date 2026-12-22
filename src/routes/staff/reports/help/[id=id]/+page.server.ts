import type { PageServerLoad } from "./$types";
import { reportedAnswer, staffLoad } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  fullBleed: true, menu: false, topRow: false,
  view: await staffLoad(event, "reports", access => reportedAnswer(access, event.params.id)),
});
