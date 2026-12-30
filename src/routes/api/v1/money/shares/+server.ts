import { moneyOn, sharesOpen, sharesWaiting } from "../../../../../features/money/money.ts";
import { sharesTold } from "../../../../../features/studio/studio.ts";
import { format, onMoney, words } from "../money.server.ts";

export const GET = onMoney(
  root => moneyOn(root) || sharesOpen(root),
  async ({ locals: { root } }, userId) => {
    const shares = await sharesWaiting(userId, { on: moneyOn(root), open: sharesOpen(root) });
    return shares.asks.length || shares.studios.length ? sharesTold(shares, words, format) : null;
  },
);
