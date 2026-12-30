import type { RequestHandler } from "./$types";
import { updatesOf, text } from "../../../../../features/games/games.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";
import { notFromElsewhere, signedIn } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewhere(async ({ locals, params }) => {
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals, async (_, game) => updatesOf(game).list());
});

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, async (_, game) => updatesOf(game).save(await bodyOf(request)));
});

export const PATCH: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, async (_, game) => {
    const input = await bodyOf(request);
    return updatesOf(game).save(input, text(input.id));
  });
});

export const DELETE: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, async (_, game) => updatesOf(game).remove(text((await bodyOf(request)).id)));
});
