import type { RequestHandler } from "./$types";
import { makingLanguages } from "../../../../../features/languages/languages.ts";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

/** One more language for the game's page. Our AI writes the first try after the answer, where it does. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingLanguages(game, locals.root).add((await bodyOf(request)).language),
  );
});
