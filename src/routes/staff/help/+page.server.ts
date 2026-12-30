import type { PageServerLoad } from "./$types";
import { chatsRoom, staffLoad } from "../../../features/staff/staff.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "chats", access => chatsRoom(access, event.url.searchParams.get("show"))),
});
