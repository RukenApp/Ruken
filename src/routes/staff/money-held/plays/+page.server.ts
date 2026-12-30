import type { PageServerLoad } from "./$types";
import { playsRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_hold", access => playsRoom(access, event.url.searchParams, event.locals.root)),
});
