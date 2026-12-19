import type { RequestHandler } from "./$types";
import { makerRequest } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401 });
  const { userId } = viewer;
  const slug = params.game;
  return makerRequest(slug, userId, (games, game) => game.state === "live"
    ? games.sendLiveChanges(slug, userId, locals.root?.files) : games.sendForReview(slug, userId, locals.root?.files));
};
