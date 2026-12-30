import type { PageServerLoad } from "./$types";
import { staffLoad, report } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "reports", access => report(access, event.locals.root)),
});
