import { studioInboxCount } from "../../features/gethelp/gethelp.ts";
import { makerGameCount } from "../../features/games/games.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { viewer } = event.locals;
  if (!viewer) return { count: null, inboxCount: 0 };
  const [count, inboxCount] = await Promise.all([makerGameCount(viewer.userId), studioInboxCount(viewer.userId)]);
  return { count, inboxCount, name: viewer.name };
};
