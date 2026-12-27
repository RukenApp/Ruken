import { fansOpen, moneyOn, sharesOpen } from "../../../features/money/money.ts";
import { studiosOpen } from "../../../features/studios/studios.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({ pays: moneyOn(locals.root), shares: sharesOpen(locals.root), fans: fansOpen(locals.root), team: studiosOpen(locals.root) });
