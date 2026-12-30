import type { RequestHandler } from "./$types";
import { gate } from "../../../../../features/creators/creators.ts";
import { emptyPrivately } from "../../../../../lib/server/from-here.ts";
import { earnedBy, earnedMonth } from "../../../../../features/money/store/creator-earned.ts";
import { moneyOn, toMonth } from "../../../../../features/money/money.ts";
import { match } from "../../../../../params/month.ts";
import { onMoney } from "../money.server.ts";

const read = onMoney(
  root => gate(root, "pool"),
  async ({ locals: { root }, url }, userId) => {
    const month = url.searchParams.get("month"),
      on = moneyOn(root);
    if (month === null) return earnedBy(userId, on);
    if (!match(month)) return null;
    const statement = await earnedMonth(userId, toMonth(month), on);
    if (!statement) return null;
    const { finalOn, paid, cents, lines, holds } = statement;
    return { month, finalOn, paid, cents, lines, holds };
  },
);

export const GET: RequestHandler = async event => {
  if (!gate(event.locals.root, "/api/v1/money/creators")) return emptyPrivately(404);
  return read(event);
};
