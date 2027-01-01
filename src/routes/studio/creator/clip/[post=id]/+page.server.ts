import { error } from "@sveltejs/kit";
import { gate, ownClipPage } from "../../../../../features/creators/creators.ts";
import { systemClock } from "../../../../../lib/clock.ts";
import { fileReader } from "../../../../feed/viewer.server.ts";
import { maker } from "../../../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

/** One clip of one's own. Somebody else's is a page that isn't there, also when it is in the feed. */
export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/creator/clip/[post=id]")) error(404);
  const { locals, params, cookies } = event,
    viewer = maker(event, "private, no-store");
  const clip = await ownClipPage(locals.root, viewer, params.post, fileReader(locals, cookies).cookie());
  if (!clip) error(404);
  return { menu: "computer", clip, asOf: systemClock.epochMs() };
};
