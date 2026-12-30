import { addMonths, monthOf, type Month } from "../../src/features/money/calendar.ts";
import { checkMonth } from "../../src/features/money/daily.ts";
import { postPayments } from "../../src/features/money/store/incoming.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "./books.ts";

/** The month before last, whose 10th is always over: the staff presses go by the real clock. */
export const twoBack = (): Month => addMonths(monthOf(Date.now()), -2);

/** Empty books but for one membership of $9.99 in the month before last, which has closed. Every ask to make a month final is taken back. */
export async function closedMonth(db: TestDatabase["prisma"]) {
  const books = booksIn(db),
    month = twoBack();
  await books.clear();
  await db.staffAsk.updateMany({
    where: { kind: "money_final", answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: "nobody" },
  });
  await books.charge(`${month}-05T18:00:00Z`);
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
  await books.close(month);
  return { books, month };
}
/** Checks it against the fake, and answers what that said. */
export async function checkedMonth(db: TestDatabase["prisma"], month: Month) {
  const answer = await asRequest(db, () =>
    checkMonth({ auth: { production: false } } as Parameters<typeof checkMonth>[0], month, "staff"),
  );
  if ("problem" in answer) throw new Error(answer.problem);
  return answer;
}
