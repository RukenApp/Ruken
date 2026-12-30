import type { PageServerLoad } from "./$types";
import { looksWaiting, safetyRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = event =>
  staffLoad(event, "reports", async access => ({
    fullBleed: true,
    menu: false,
    topRow: false,
    view: await safetyRoom(access),
    again: await looksWaiting(access),
  }));
