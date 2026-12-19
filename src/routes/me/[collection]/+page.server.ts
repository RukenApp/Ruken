import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { readScreen, viewerOf } from "../private.server.ts";
import { list } from "../../../features/you/you.ts";

export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event);
  const tab = event.params.collection;
  if (tab !== "saved" && tab !== "liked" && tab !== "reposts" && tab !== "sent") error(404);
  const games = await readScreen(list(viewer, tab));
  return { screen: { tab, games: games ?? [], load: games ? undefined : "failed" } as const };
};
