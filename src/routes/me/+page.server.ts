import type { PageServerLoad } from "./$types";
import { readScreen, viewerOf } from "./private.server.ts";
import { home } from "../../features/you/you.ts";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event);
  return { screen: await readScreen(home(viewer, event.locals.root.opensAt)) ?? { load: "failed" as const, recent: [], count: 0, maker: false } };
};
