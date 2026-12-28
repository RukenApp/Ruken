import { createGames } from "../../../../../features/games/games.ts";
import { versionRows } from "../../../../../features/studio/studio.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, viewer.userId, async game =>
    versionRows(game.name, await createGames().useVersion(game.slug, viewer.userId, (await bodyOf(request)).number)));
};
