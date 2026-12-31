import { redirect } from "@sveltejs/kit";
import { feedOf } from "../../../features/feed/feed.ts";
import { pickSendWords } from "../../../lib/words/sends/index.ts";
import { withBadges } from "../viewer.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, setHeaders, parent }) => {
  setHeaders({ "cache-control": "no-store" });
  const tabWords = pickSendWords((await parent()).languages).yourTurn;
  const { viewer, root } = locals;
  // What friends did is a person's. A studio has none, so its feed is the main one.
  if (locals.using) redirect(303, "/feed");
  if (!viewer) return { tabWords, first: null };
  const page = await feedOf(root).yourTurnPage(viewer.userId, viewer.ageBand);
  return { tabWords, first: await withBadges(page, locals) };
};
