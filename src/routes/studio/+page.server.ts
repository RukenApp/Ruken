import { studioInboxCount } from "../../features/gethelp/gethelp.ts";
import { makerGameCount } from "../../features/games/games.ts";
import { fansOpen, moneyOn, moneyRow, sharesOpen } from "../../features/money/money.ts";
import { moneyFormat, toLookAt } from "../../features/studio/studio.ts";
import { pickMoneyWords } from "../../lib/words/money/index.ts";
import { moneyNotices } from "../make/inbox/money.server.ts";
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
  const { languages } = await event.parent();
  const [count, inboxCount, notices, money] = await Promise.all([makerGameCount(viewer.userId), studioInboxCount(viewer.userId), moneyNotices(event.locals, viewer.userId, languages),
    moneyOn(root) || sharesOpen(root) || fansOpen(root) ? wayToMoney(viewer.userId, moneyOn(root), languages) : null]);
  return { count, inboxCount: inboxCount + toLookAt(notices), name: viewer.name, money };
};
