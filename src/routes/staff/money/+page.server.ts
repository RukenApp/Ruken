import type { PageServerLoad } from "./$types";
import { closeRow, disputesRow, fixRow, holdsRow, paydayRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close, disputes, fix, payday, held] = await Promise.all([rukenMoney(), closeRow(access), disputesRow(access), fixRow(access), paydayRow(access), holdsRow(access)]);
  return { view, close, disputes, fix, payday, held };
});
