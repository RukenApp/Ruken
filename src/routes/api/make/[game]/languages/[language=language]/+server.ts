import type { RequestHandler } from "./$types";
import { makingLanguages } from "../../../../../../features/languages/languages.ts";
import { bodyOf, makerChange } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

/** One line as the maker says it, or looked at and right. */
export const PATCH: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingLanguages(game, locals.root).say(params.language, await bodyOf(request)),
  );
});

/** Deletes a new language, or the change to one that players read. */
export const DELETE: RequestHandler = signedIn(async ({ locals, params }) => {
  return makerChange(params.game, locals, async game => makingLanguages(game, locals.root).remove(params.language));
});
