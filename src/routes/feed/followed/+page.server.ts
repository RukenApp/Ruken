import { feedOf } from "../../../features/feed/feed.ts";
import { pickActionWords } from "../../../lib/words/actions/index.ts";
import { withBadges } from "../viewer.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, setHeaders, parent }) => {
  setHeaders({ "cache-control": "no-store" });
  const tabWords = pickActionWords((await parent()).languages).followed;
  const { viewer, root } = locals;
  if (!viewer) return { tabWords, first: null };
  const { page, following } = await feedOf(root).followedPage(viewer.userId, viewer.ageBand);
  return { tabWords, first: await withBadges(page, locals), following };
};
