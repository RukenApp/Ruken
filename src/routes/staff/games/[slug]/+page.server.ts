import type { PageServerLoad } from "./$types";
import { staffLoad, review } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "to_check", access => review(access, event.locals.root)),
});
