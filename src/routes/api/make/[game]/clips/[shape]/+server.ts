import type { RequestHandler } from "./$types";
import { clipsOf, clipShape, text } from "../../../../../../features/games/games.ts";
import { bodyOf, makerRequest, makerUpload } from "../../maker.server.ts";
import { notFromElsewhere, signedIn } from "../../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewhere(async ({ locals, params }) => {
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals, async (_, game) =>
    clipsOf(locals.root, game, clipShape(params.shape)).list(),
  );
});

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerUpload(params.game, locals, async game =>
    clipsOf(locals.root, game, clipShape(params.shape)).upload(request),
  );
});

export const DELETE: RequestHandler = signedIn(async ({ request, url, locals, params }) => {
  return makerRequest(params.game, locals, async (_, game) =>
    clipsOf(locals.root, game, clipShape(params.shape)).remove(
      text((await bodyOf(request)).key),
      url.searchParams.has("undo"),
    ),
  );
});
