import { captureException } from "@sentry/sveltekit";
import { withReasons } from "../../../../features/checks/checks.ts";
import { makingExtras } from "../../../../features/store/store.ts";
import { earnedPerExtra, editable, storeClosed } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event),
    { slug, name } = game;
  const page = { menu: "computer", slug, name };
  try {
    const extras = await withReasons(game, await makingExtras(event.locals.root.files, game).list());
    const [closed, yours] = await Promise.all([
      storeClosed(event.locals, game),
      earnedPerExtra(event.locals, game, extras),
    ]);
    return { ...page, extras, yours, closed };
  } catch (cause) {
    captureException(cause);
    return { ...page, extras: null, closed: null };
  }
};
