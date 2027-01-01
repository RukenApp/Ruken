import { fansOpen, moneyOn, sharesOpen } from "../../../features/money/money.ts";
import { deeperOpen } from "../../../features/games/games.ts";
import { noticesOpen, playerEmailsOpen } from "../../../features/notices/notices.ts";
import { editorsOpen, historyOpen, studiosOpen, usingOpen } from "../../../features/studios/studios.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({
  pays: moneyOn(locals.root),
  shares: sharesOpen(locals.root),
  fans: fansOpen(locals.root),
  team: studiosOpen(locals.root),
  editors: editorsOpen(locals.root),
  history: historyOpen(locals.root),
  asStudio: usingOpen(locals.root),
  deeper: deeperOpen(locals.root),
  notices: noticesOpen(locals.root),
  playerEmails: playerEmailsOpen(locals.root),
  // Only a vendor is sent anything.
  translates: locals.root.translator.name === "vendor",
});
