import { fansOpen, moneyOn, sharesOpen } from "../../../features/money/money.ts";
import { deeperOpen } from "../../../features/games/games.ts";
import { noticesOpen } from "../../../features/notices/notices.ts";
import { editorsOpen, historyOpen, studiosOpen } from "../../../features/studios/studios.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({ pays: moneyOn(locals.root), shares: sharesOpen(locals.root), fans: fansOpen(locals.root), team: studiosOpen(locals.root), editors: editorsOpen(locals.root), history: historyOpen(locals.root), deeper: deeperOpen(locals.root), notices: noticesOpen(locals.root) });
