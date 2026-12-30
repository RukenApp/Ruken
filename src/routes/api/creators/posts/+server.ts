import { empty, fieldsOf, noStore } from "../../../../features/actions/actions.ts";
import { gamesToPost, gate, mayPost, startClip } from "../../../../features/creators/creators.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!gate(locals.root, "/api/creators/posts")) return empty(404);
  if (!locals.viewer) return empty(401);
  const query = url.searchParams.get("q")?.trim() ?? "";
  if (query.length > 100) return empty(400);
  if (await mayPost(locals.viewer, gate(locals.root, "young"))) return empty(403);
  return Response.json(await gamesToPost(locals.viewer, query), { headers: noStore });
};

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/posts")) return empty(404);
  if (!locals.viewer) return empty(401);
  const body = await fieldsOf(request);
  if (body instanceof Response) return body;
  const { game, bytes, type } = body;
  if (
    Object.keys(body).length !== 3 ||
    typeof game !== "string" ||
    !game ||
    game.length > 100 ||
    typeof bytes !== "number" ||
    typeof type !== "string"
  )
    return empty(400);
  const result = await startClip(locals.root, locals.viewer, { game, bytes, type });
  return Response.json(result, { headers: noStore, status: "id" in result ? 201 : 409 });
};
