import type { PageServerLoad } from "./$types";
import { closeRow, disputesRow, holdsRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close, disputes, held] = await Promise.all([rukenMoney(), closeRow(access), disputesRow(access), holdsRow(access)]);
  return { view, close, disputes, held };
});
