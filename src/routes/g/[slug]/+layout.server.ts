import { error } from "@sveltejs/kit";
import { gamePage } from "../../../features/games/games.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, params, setHeaders, url }) => {
  setHeaders({ "cache-control": "no-store" });
  // Recheck permissions on every inner page and provider return, even for the same slug.
  const game = await gamePage(params.slug, locals.viewer);
  if (game.state === "missing") error(404);
  return { game, fullBleed: true, address: url.pathname };
};
