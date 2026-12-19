import { error, redirect } from "@sveltejs/kit";
import { GameError } from "../../../../features/games/games.ts";
import { playtests } from "../../../../features/playtest/playtest.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, locals, url, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(url.pathname));
  try {
    return { fullBleed: true, menu: false, room: await playtests(locals.root).pageFor(params.game, locals.viewer.userId) };
  } catch (cause) {
    if (cause instanceof GameError) error(404);
    throw cause;
  }
};
