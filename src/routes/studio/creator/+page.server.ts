import { error } from "@sveltejs/kit";
import { creatorStudio, studioOpen, studioStreams } from "../../../features/creators/creators.ts";
import { fileReader } from "../../feed/viewer.server.ts";
import { maker } from "../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

/** Even with the gates shut, someone with a clip or channel can still remove it. */
export const load: PageServerLoad = async event => {
  const { locals, cookies } = event,
    { root } = locals;
  if (!locals.viewer && !studioOpen(root)) {
    event.setHeaders({ "cache-control": "private, no-store" });
    error(404);
  }
  const viewer = maker(event, "private, no-store");
  const studio = await creatorStudio(root, viewer, fileReader(locals, cookies).cookie());
  if (!studio) error(404);
  return { menu: "computer", studio, streams: await studioStreams(root, viewer) };
};
