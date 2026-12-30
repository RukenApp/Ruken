import { error } from "@sveltejs/kit";
import { checkResult } from "../../../../features/games/games.ts";
import { pageOf } from "../../../../features/store/store.ts";
import { storeSlot } from "../store-slot.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, request, cookies, url }) => {
  const { game, languages } = await parent();
  const store =
    game.state === "ready"
      ? await storeSlot(pageOf, params.slug, game.maker, languages, { locals, request, cookies })
      : null;
  // While buying isn't open there is no store, and its address is like any other that doesn't exist.
  if (!store) error(404);
  // An age check that was asked for before buying comes back here.
  const result =
    store.step === "age-check" && locals.viewer && url.searchParams.has("checked")
      ? await checkResult(locals.viewer)
      : undefined;
  return { store, result };
};
