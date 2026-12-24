import { moneyOn } from "../../../features/money/money.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({ pays: moneyOn(locals.root) });
