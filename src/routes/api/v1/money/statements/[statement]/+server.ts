import { moneyOn, statementPage } from "../../../../../../features/money/money.ts";
import { statementTold } from "../../../../../../features/studio/studio.ts";
import { match } from "../../../../../../params/id.ts";
import { format, onMoney, words } from "../../money.server.ts";

export const GET = onMoney(moneyOn, async ({ params: { statement = "" } }, userId) => {
  const page = match(statement) ? await statementPage(statement, userId) : null;
  return page && statementTold(page, words, format);
});
