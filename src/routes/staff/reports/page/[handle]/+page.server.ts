import type { PageServerLoad } from "./$types";
import { pageCase, staffLoad } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "reports", access => pageCase(access, event.params.handle)),
});
