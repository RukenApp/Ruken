import { editionFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import { editionsOf } from "../../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange } from "../../../maker.server.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

/** Copies a version's files from GitHub. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => {
    const { id } = await editionsOf(game).get(params.edition);
    await editionFilesOf(locals.root, game, id).pull(await bodyOf(request));
  });
});
