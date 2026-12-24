import { fansOpen, moneyOn, moneyPage, sharesOpen } from "../../../../features/money/money.ts";
import { moneyTold } from "../../../../features/studio/studio.ts";
import { format, onMoney, words } from "./money.server.ts";

export const GET = onMoney(root => moneyOn(root) || sharesOpen(root) || fansOpen(root), async ({ locals: { root } }, userId) => {
  const page = await moneyPage(userId, { on: moneyOn(root), open: sharesOpen(root) });
  return page && moneyTold(page, words, format);
});
