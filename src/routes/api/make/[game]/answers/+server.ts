import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { ownGameOr404 } from "../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerRequest } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401 });
  const { userId } = viewer;
  const slug = params.game;
  return makerRequest(slug, userId, async games => {
    const input = await bodyOf(request);
    const saved = await games.answers(slug, userId, input);
    if (input.question === "files") {
      const game = await ownGameOr404(games, slug, userId);
      await gameFilesOf(locals.root).pull(game);
    }
    return saved;
  });
};
