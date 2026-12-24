import { captureException } from "@sentry/sveltekit";
import { withReasons } from "../../../../features/checks/checks.ts";
import { makingExtras, storeIsOff, storePaymentsOf } from "../../../../features/store/store.ts";
import { editable } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event), { root } = event.locals, { slug, name } = game;
  const page = { menu: false, slug, name };
  try {
    const [extras, off] = await Promise.all([withReasons(game, await makingExtras(root.files, game).list()), storeIsOff(game.id)]);
    return { ...page, extras, closed: off ? "ruken" as const : storePaymentsOf(root).name === "off" ? "notOpen" as const : null };
  } catch (cause) {
    captureException(cause);
    return { ...page, extras: null, closed: null };
  }
};
