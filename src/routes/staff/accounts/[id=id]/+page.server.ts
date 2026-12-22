import type { PageServerLoad } from "./$types";
import { accountRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  fullBleed: true, menu: false, topRow: false,
  view: await staffLoad(event, "look_up", access => accountRoom(access, event.params.id)),
});
