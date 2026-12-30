import type { PageServerLoad } from "./$types";
import {
  cashOutRow,
  closeRow,
  disputesRow,
  fixRow,
  holdsRow,
  paydayRow,
  questionsRow,
  rukenMoney,
  staffLoad,
  whoRow,
} from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event =>
  await staffLoad(event, "money_see", async access => {
    const [view, close, disputes, fix, payday, held, people, questions, cashOut] = await Promise.all([
      rukenMoney(),
      closeRow(access),
      disputesRow(access),
      fixRow(access),
      paydayRow(access),
      holdsRow(access),
      whoRow(),
      questionsRow(access.pool),
      cashOutRow(access),
    ]);
    return { view, close, disputes, fix, payday, held, people, questions, cashOut };
  });
