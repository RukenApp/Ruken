import { error } from "@sveltejs/kit";
import { gamePage } from "../../../features/games/games.ts";
import { reportsOpen } from "../../../features/kit/kit.ts";
import { pageIn } from "../../../features/languages/languages.ts";
import { pageAs } from "../../../features/studios/studios.ts";
import { inTheirs } from "../../api/their-language.server.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, params, setHeaders, url, request, cookies }) => {
  setHeaders({ "cache-control": "private, no-store" });
  // Recheck permissions on every inner page and provider return, even for the same slug.
  // Both at once, so nobody waits longer for a page in their language.
  const [game, language] = await Promise.all([
    gamePage(params.slug, locals.viewer),
    inTheirs(params.slug, { request, cookies }),
  ]);
  if (game.state === "missing") error(404);
  // Nobody can earn one yet, so none is shown.
  if (game.state === "ready" && !reportsOpen(locals.root)) game.achievements = [];
  const as = pageAs(locals);
  if (game.state !== "ready") return { ...as, game, fullBleed: true, menu: "computer", address: url.pathname };
  return {
    ...as,
    game: pageIn(game, language),
    tabName: game.name,
    fullBleed: true,
    menu: "computer",
    address: url.pathname,
  };
};
