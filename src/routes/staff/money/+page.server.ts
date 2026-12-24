import type { PageServerLoad } from "./$types";
import { closeRow, disputesRow, fixRow, holdsRow, questionsRow, rukenMoney, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => await staffLoad(event, "money_see", async access => {
  const [view, close, disputes, fix, held, questions] = await Promise.all([rukenMoney(), closeRow(access), disputesRow(access), fixRow(access), holdsRow(access), questionsRow()]);
  return { view, close, disputes, fix, held, questions };
});
