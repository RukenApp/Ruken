import type { PageServerLoad } from "./$types";
import { looksWaiting, reportList, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = event =>
  staffLoad(event, "reports", async access => ({
    view: await reportList(access, event.locals.root),
    again: await looksWaiting(access),
  }));
