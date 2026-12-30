import { gate, takePosts } from "../../../../../features/creators/creators.ts";
import { GameError } from "../../../../../features/games/games.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { bodyOf, makerChange } from "../maker.server.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
  if (!gate(locals.root, "/api/make/[game]/fan-clips")) return new Response(null, { status: 404, headers: privately });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: privately });
  const response = await makerChange(params.game, locals, async game => {
    const body = await bodyOf(request),
      { on } = body,
      w = pickMakerWords(asked()).questions;
    if (game.state !== "live" && game.state !== "taken_off") throw new GameError(w.missing, 404);
    if (typeof on !== "boolean" || Object.keys(body).length !== 1) throw new GameError(w.invalid);
    if (!(await takePosts(viewer.userId, game.id, on))) throw new GameError(w.missing, 404);
    return { on };
  });
  response.headers.set("cache-control", privately["cache-control"]);
  return response;
});
