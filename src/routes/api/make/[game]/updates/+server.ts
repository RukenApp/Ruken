import type { RequestHandler } from "./$types";
import { updatesOf, text } from "../../../../../features/games/games.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";

export const GET: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.has("origin") && request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) =>
    updatesOf(game).list());
};

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) =>
    updatesOf(game).save(await bodyOf(request)));
};

export const PATCH: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) => {
    const input = await bodyOf(request);
    return updatesOf(game).save(input, text(input.id));
  });
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals.viewer.userId, async (_, game) =>
    updatesOf(game).remove(text((await bodyOf(request)).id)));
};
