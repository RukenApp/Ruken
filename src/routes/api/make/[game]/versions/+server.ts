import { gamesBy } from "../../../../../features/games/games.ts";
import { versionRows } from "../../../../../features/studio/studio.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    versionRows(
      game.name,
      await gamesBy(game.hand).useVersion(game.slug, game.makerUserId, (await bodyOf(request)).number),
    ),
  );
});
