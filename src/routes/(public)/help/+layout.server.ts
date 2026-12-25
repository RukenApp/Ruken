import { helpChatOpen } from "../../../features/helpchat/helpchat.ts";
import { moneyOn } from "../../../features/money/money.ts";
import type { LayoutServerLoad } from "./$types";

/** `When do I get paid?` is in Help only where somebody can be paid, and `Ask Ruken` only where the help chat is open. */
export const load: LayoutServerLoad = ({ locals }) => ({ pays: moneyOn(locals.root), chat: helpChatOpen(locals.root) });
