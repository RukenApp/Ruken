import type { PageServerLoad } from "./$types";
import { staffLoad, whoRoom } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access => whoRoom(access)),
  tab: event.url.searchParams.get("tab"),
});
