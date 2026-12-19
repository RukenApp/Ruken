import { makerGameCount } from "../../features/games/games.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { viewer } = event.locals;
  return { count: viewer ? await makerGameCount(viewer.userId) : null, name: viewer?.name };
};
