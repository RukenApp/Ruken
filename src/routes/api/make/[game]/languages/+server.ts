import type { RequestHandler } from "./$types";
import { makingLanguages } from "../../../../../features/languages/languages.ts";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

/** One more language for the game's page. Our AI writes the first try after the answer, where it does. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game =>
    makingLanguages(game, locals.root).add((await bodyOf(request)).language),
  );
};
