import type { RequestHandler } from "./$types";
import { clipsOf, clipShape, text } from "../../../../../../features/games/games.ts";
import { bodyOf, makerRequest } from "../../maker.server.ts";

export const GET: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.has("origin") && request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) =>
    clipsOf(locals.root, game, clipShape(params.shape)).list());
};

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) =>
    clipsOf(locals.root, game, clipShape(params.shape)).upload(request));
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) =>
    clipsOf(locals.root, game, clipShape(params.shape)).remove(text((await bodyOf(request)).key), url.searchParams.has("undo")));
};
