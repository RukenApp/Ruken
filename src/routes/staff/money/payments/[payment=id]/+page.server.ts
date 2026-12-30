import type { PageServerLoad } from "./$types";
import { paymentRoom, staffLoad } from "../../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access => paymentRoom(access, event.params.payment)),
});
