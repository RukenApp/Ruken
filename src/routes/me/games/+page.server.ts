import type { PageServerLoad } from "./$types";
import { readScreen, viewerOf } from "../private.server.ts";
import { library } from "../../../features/you/you.ts";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event);
  return {
    screen: (await readScreen(library(viewer, event.locals.root.opensAt))) ?? {
      load: "failed" as const,
      now: new Date(0),
      played: [],
      wishlist: [],
      playtests: [],
    },
  };
};
