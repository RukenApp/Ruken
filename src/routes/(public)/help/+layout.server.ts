import { moneyOn } from "../../../features/money/money.ts";
import type { LayoutServerLoad } from "./$types";

/** `When do I get paid?` is in Help only where somebody can be paid. */
export const load: LayoutServerLoad = ({ locals }) => ({ pays: moneyOn(locals.root) });
