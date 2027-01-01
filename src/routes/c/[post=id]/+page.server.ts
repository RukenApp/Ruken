import { error, redirect } from "@sveltejs/kit";
import { gate } from "../../../features/creators/creators.ts";
import { feedOf } from "../../../features/feed/feed.ts";
import { deeperOpen } from "../../../features/games/games.ts";
import { pickCreatorsWords } from "../../../lib/words/creators/index.ts";
import { pickSendWords } from "../../../lib/words/sends/index.ts";
import { feedViewer, fileReader, withBadges } from "../../feed/viewer.server.ts";
import type { PageServerLoad } from "./$types";

/** One post, first in the feed. One that this person can't see is a page that isn't there, whatever the reason. */
export const load: PageServerLoad = async ({ locals, params, parent, setHeaders, cookies }) => {
  if (!gate(locals.root, "/c/[post=id]")) error(404);
  setHeaders({ "cache-control": "private, no-store" });
  const found = await feedOf(locals.root, fileReader(locals, cookies)).pageForPost(
    params.post,
    ...(await feedViewer(locals)),
  );
  if (!found) error(404);
  // It shows what the person marked and follows, so whoever uses a studio sees the post's game instead.
  if (locals.using) redirect(303, "/g/" + found.lead.slug);
  const { page, lead, picture } = found,
    { languages } = await parent();
  return {
    first: await withBadges(page, locals),
    unseenLabel: page.unseen ? pickSendWords(languages).yourTurn.unseenLabel : undefined,
    fullBleed: true,
    counts: deeperOpen(locals.root),
    // What a shared link shows is about the game, and never says whose the post is.
    preview: { name: lead.name, line: pickCreatorsWords(languages).feed.preview[lead.post.kind], picture },
  };
};
