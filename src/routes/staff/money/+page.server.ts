import type { PageServerLoad } from "./$types";
import { closeRow, disputesRow, fixRow, paydayRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close, disputes, fix, payday] = await Promise.all([rukenMoney(), closeRow(access), disputesRow(access), fixRow(access), paydayRow(access)]);
  return { view, close, disputes, fix, payday };
});
