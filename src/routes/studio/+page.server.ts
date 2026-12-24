import { studioInboxCount } from "../../features/gethelp/gethelp.ts";
import { makerGameCount } from "../../features/games/games.ts";
import { fansOpen, moneyOn, moneyRow, sharesOpen } from "../../features/money/money.ts";
import { moneyFormat } from "../../features/studio/studio.ts";
import { pickMoneyWords } from "../../lib/words/money/index.ts";
import type { PageServerLoad } from "./$types";

/** The way to Money, written here so the page loads none of Money's words. */
async function wayToMoney(userId: string, on: boolean, languages: string[]) {
  const row = await moneyRow(userId, on), w = pickMoneyWords(languages), f = moneyFormat(w.locale);
  return row && { title: w.home.title, line: row.asked ? w.home.asked : row.soFar ? w.home.soFar(f.month(row.soFar.month), f.price(row.soFar.cents)) : w.home.none };
}

export const load: PageServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { viewer, root } = event.locals;
  if (!viewer) return { count: null, inboxCount: 0, money: null };
  const [count, inboxCount, money] = await Promise.all([makerGameCount(viewer.userId), studioInboxCount(viewer.userId),
    moneyOn(root) || sharesOpen(root) || fansOpen(root) ? wayToMoney(viewer.userId, moneyOn(root), (await event.parent()).languages) : null]);
  return { count, inboxCount, name: viewer.name, money };
};
