import type { PageServerLoad } from "./$types";
import { closeRow, disputesRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close, disputes] = await Promise.all([rukenMoney(), closeRow(access), disputesRow(access)]);
  return { view, close, disputes };
});
