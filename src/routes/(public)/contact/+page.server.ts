import type { PageServerLoad } from "./$types";
import { helpChatOpen } from "../../../features/helpchat/helpchat.ts";

/** Whether they can ask from their own inbox too: signed in, and where questions to Ruken are open. */
export const load: PageServerLoad = ({ locals }) => ({ chat: !!locals.viewer && helpChatOpen(locals.root) });
