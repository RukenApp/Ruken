import { recordRoom, staffLoad } from "../../../features/staff/staff.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "every_job", access => recordRoom(access, event.url.searchParams.get("show"))),
});
