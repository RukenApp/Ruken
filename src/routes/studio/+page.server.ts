import { studioInboxCount } from "../../features/gethelp/gethelp.ts";
import { makerGameCount } from "../../features/games/games.ts";
import { fansOpen, moneyOn, sharesOpen } from "../../features/money/money.ts";
import { moneyAtHome } from "../make/inbox/money.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { viewer, root } = event.locals;
  if (!viewer) return { count: null, inboxCount: 0, money: null };
  const { languages } = await event.parent();
  const [count, inboxCount, money] = await Promise.all([makerGameCount(viewer.userId), studioInboxCount(viewer.userId), moneyOn(root) || sharesOpen(root) || fansOpen(root) ? moneyAtHome(event.locals, viewer.userId, languages) : null]);
  return { count, inboxCount: inboxCount + (money?.toLookAt ?? 0), name: viewer.name, money: money && money.way };
};
