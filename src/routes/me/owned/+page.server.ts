import { error } from "@sveltejs/kit";
import { storePaymentsOf } from "../../../features/store/store.ts";
import { owned } from "../../../features/you/you.ts";
import { readScreen, viewerOf } from "../private.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event),
    buying = storePaymentsOf(event.locals.root).name !== "off";
  const read = await readScreen(owned(viewer, buying).then(screen => ({ screen })));
  // Nobody can buy yet and they own nothing, so there is no such page.
  if (read && !read.screen) error(404);
  return { screen: read?.screen ?? { load: "failed" as const, now: new Date(0), rows: [], older: false } };
};
