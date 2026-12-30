import type { PageServerLoad } from "./$types";
import { listingCase, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "to_check", access => listingCase(access, event.params.listing)),
});
