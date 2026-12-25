import { error } from "@sveltejs/kit";
import { gamePage } from "../../../features/games/games.ts";
import { reportsOpen } from "../../../features/kit/kit.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, params, setHeaders, url }) => {
  setHeaders({ "cache-control": "private, no-store" });
  // Recheck permissions on every inner page and provider return, even for the same slug.
  const game = await gamePage(params.slug, locals.viewer);
  if (game.state === "missing") error(404);
  // Nobody can earn one yet, so none is shown.
  if (game.state === "ready" && !reportsOpen(locals.root)) game.achievements = [];
  return { game, fullBleed: true, address: url.pathname };
};
