import { captureException } from "@sentry/sveltekit";
import { makingLanguages } from "../../../../features/languages/languages.ts";
import { editable } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event),
    { slug, name } = game,
    making = makingLanguages(game, event.locals.root);
  const page = { menu: "computer", slug, name, ai: making.ai, off: game.state === "taken_off" };
  try {
    return { ...page, languages: await making.list() };
  } catch (cause) {
    captureException(cause);
    return { ...page, languages: null };
  }
};
