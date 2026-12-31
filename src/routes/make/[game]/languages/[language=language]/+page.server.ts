import { error } from "@sveltejs/kit";
import { quietTeam } from "../../../../../features/accounts/accounts.ts";
import { withReasons } from "../../../../../features/checks/checks.ts";
import { makingLanguages } from "../../../../../features/languages/languages.ts";
import { editable } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event),
    { slug, name } = game,
    making = makingLanguages(game, event.locals.root);
  const [found] = await withReasons(
    game,
    (await making.list()).filter(({ code }) => code === event.params.language),
  );
  if (!found) error(404);
  const { why, ...language } = found;
  return {
    menu: "computer",
    slug,
    name,
    language,
    why,
    ai: making.ai,
    off: game.state === "taken_off",
    edits: !!game.hand?.edits,
    quiet: await quietTeam(game.makerUserId),
    inbox: event.url.searchParams.has("inbox"),
  };
};
