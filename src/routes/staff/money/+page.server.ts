import type { PageServerLoad } from "./$types";
import { closeRow, questionsRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close, questions] = await Promise.all([rukenMoney(), closeRow(access), questionsRow()]);
  return { view, close, questions };
});
