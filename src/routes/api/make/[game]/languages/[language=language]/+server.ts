import type { RequestHandler } from "./$types";
import { makingLanguages } from "../../../../../../features/languages/languages.ts";
import { bodyOf, makerChange, noStore } from "../../maker.server.ts";

/** One line as the maker says it, or looked at and right. */
export const PATCH: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game =>
    makingLanguages(game, locals.root).say(params.language, await bodyOf(request)),
  );
};

/** Deletes a new language, or the change to one that players read. */
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => makingLanguages(game, locals.root).remove(params.language));
};
