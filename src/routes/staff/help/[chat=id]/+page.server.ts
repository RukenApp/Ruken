import type { PageServerLoad } from "./$types";
import { chatRoom, staffLoad } from "../../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "chats", access => chatRoom(access, event.params.chat, event.locals.root)),
});
