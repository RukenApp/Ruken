import type { PageServerLoad } from "./$types";
import { closeRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close] = await Promise.all([rukenMoney(), closeRow(access)]);
  return { view, close };
});
