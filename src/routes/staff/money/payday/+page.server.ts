import type { PageServerLoad } from "./$types";
import { paydayRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => {
  const asked = event.url.searchParams;
  return {
    view: await staffLoad(event, "money_see", access => paydayRoom(access, asked.get("list"), asked.get("payout"))),
  };
};
