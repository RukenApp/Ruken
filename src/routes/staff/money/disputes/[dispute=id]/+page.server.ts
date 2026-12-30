import type { PageServerLoad } from "./$types";
import { disputeRoom, staffLoad } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access => disputeRoom(access, event.params.dispute)),
});
