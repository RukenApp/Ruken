import { error } from "@sveltejs/kit";
import { gamePage } from "../../../features/games/games.ts";
import { reportsOpen } from "../../../features/kit/kit.ts";
import { pageFor } from "../../../features/languages/languages.ts";
import { pageAs } from "../../../features/studios/studios.ts";
import { pageWords } from "../../api/their-language.server.ts";
import { isOff } from "../../../lib/hidden.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, params, setHeaders, url, request, cookies, depends }) => {
  depends("game:words");
  setHeaders({ "cache-control": "private, no-store" });
  // Recheck permissions on every inner page and provider return, even for the same slug.
  // Both at once, so nobody waits longer for a page in their language.
  const [game, language] = await Promise.all([
    gamePage(params.slug, locals.viewer),
    pageWords(params.slug, { request, cookies }),
  ]);
  if (game.state === "missing") error(404);
  // None is shown where nobody can earn one or they are hidden.
  if (game.state === "ready" && (!reportsOpen(locals.root) || isOff(locals.root, "store"))) game.achievements = [];
  const as = pageAs(locals);
  if (game.state !== "ready")
    return {
      ...as,
      game,
      translate: null,
      translates: false,
      fullBleed: true,
      menu: "computer",
      address: url.pathname,
    };
  return {
    ...as,
    ...pageFor(game, language, locals.root),
    translates: !!language,
    tabName: game.name,
    fullBleed: true,
    menu: "computer",
    address: url.pathname,
  };
};
