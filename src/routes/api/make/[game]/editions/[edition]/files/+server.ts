import { editionFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import { editionsOf } from "../../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange, noStore } from "../../../maker.server.ts";

/** Copies a version's files from GitHub. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => {
    const { id } = await editionsOf(game).get(params.edition);
    await editionFilesOf(locals.root, game, id).pull(await bodyOf(request));
  });
};
