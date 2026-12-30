import { json } from "@sveltejs/kit";
import { GameError, gamesBy, text } from "../../../../features/games/games.ts";
import { handOf } from "../../../../features/studios/studios.ts";
import { makerHeaders, bodyOf } from "../[game]/maker.server.ts";
import type { RequestHandler } from "./$types";
import { signedIn } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ locals, request }, viewer) => {
  try {
    const games = gamesBy(handOf(locals.person?.userId, locals.studio));
    const body = await bodyOf(request);
    const slug = text(body.slug);
    if (body.check === true) return json({ slug: await games.freeSlug(slug) }, { headers: makerHeaders });
    const created = await games.createGame(viewer.userId, text(body.name), slug);
    return json({ slug: created.slug }, { headers: makerHeaders });
  } catch (e) {
    if (!(e instanceof GameError)) throw e;
    return json({ problem: e.message, suggestion: e.suggestion }, { status: e.status, headers: makerHeaders });
  }
});
