import { gate, linkChannel } from "../../../../features/creators/creators.ts";
import { match } from "../../../../params/place.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  if (!gate(locals.root, "/api/creators/streams")) return new Response(null, { status: 404, headers: privately });
  if (!locals.viewer) return new Response(null, { status: 401, headers: privately });
  const body = (await request.json().catch(() => null)) as { place?: unknown } | null;
  const place = body?.place;
  if (typeof place !== "string" || !match(place)) return new Response(null, { status: 400, headers: privately });
  const answer = await linkChannel(locals.root, locals.viewer, place);
  if ("problem" in answer)
    return Response.json(answer, {
      status: answer.problem === "age" ? 403 : answer.problem === "linked" ? 409 : 503,
      headers: privately,
    });
  return Response.json({ go: answer.go.href }, { headers: privately });
});
