import { error } from "@sveltejs/kit";
import { creatorStudio, studioOpen } from "../../../features/creators/creators.ts";
import { fileReader } from "../../feed/viewer.server.ts";
import { maker } from "../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

/** It asks no gate itself: `creators` does, and leaves this page to whoever still has a clip or a channel here once the gates are shut again. */
export const load: PageServerLoad = async event => {
  const { locals, cookies } = event, { root, viewer } = locals;
  const studio = viewer && await creatorStudio(root, viewer, fileReader(locals, cookies).cookie());
  if (viewer ? !studio : !studioOpen(root)) error(404);
  // Whoever isn't signed in goes to do that.
  maker(event, "private, no-store");
  return { menu: false, studio };
};
