import { error } from "@sveltejs/kit";
import { pageOf } from "../../../../features/store/store.ts";
import { storeSlot } from "../store-slot.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent }) => {
  const { game, languages } = await parent();
  const store = game.state === "ready" ? await storeSlot(pageOf, params.slug, game.maker, languages, locals) : null;
  // While buying isn't open there is no store, and its address is like any other that doesn't exist.
  if (!store) error(404);
  return { store };
};
