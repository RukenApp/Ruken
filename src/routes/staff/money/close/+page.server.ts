import type { PageServerLoad } from "./$types";
import { closeRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "money_see", access =>
    closeRoom(access, { wanted: event.url.searchParams.get("month") }),
  ),
});
