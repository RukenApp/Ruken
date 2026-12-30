import type { PageServerLoad } from "./$types";
import { cashOutRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access => cashOutRoom(access, event.url.searchParams.get("payout"))),
});
