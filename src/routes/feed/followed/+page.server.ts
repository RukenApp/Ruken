import { redirect } from "@sveltejs/kit";
import { pickSendWords } from "../../../lib/words/sends/index.ts";
import { feedOf } from "../../../features/feed/feed.ts";
import { pickActionWords } from "../../../lib/words/actions/index.ts";
import { fileReader, withBadges } from "../viewer.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, setHeaders, parent, cookies }) => {
  setHeaders({ "cache-control": "no-store" });
  const { languages } = await parent();
  const tabWords = pickActionWords(languages).followed;
  const { viewer, root } = locals;
  // What friends did is a person's. A studio has none, so its feed is the main one.
  if (locals.using) redirect(303, "/feed");
  if (!viewer) return { tabWords, first: null };
  const { page, following } = await feedOf(root, fileReader(locals, cookies)).followedPage(
    viewer.userId,
    viewer.ageBand,
  );
  const unseenLabel = page.unseen ? pickSendWords(languages).yourTurn.unseenLabel : undefined;
  return { tabWords, unseenLabel, first: await withBadges(page, locals), following };
};
