import { fansOpen, moneyOn, sharesOpen } from "../../../features/money/money.ts";
import { deeperOpen } from "../../../features/games/games.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({ pays: moneyOn(locals.root), shares: sharesOpen(locals.root), fans: fansOpen(locals.root), deeper: deeperOpen(locals.root) });
