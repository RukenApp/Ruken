import { gate, linkChannel } from "../../../../features/creators/creators.ts";
import { match } from "../../../../params/place.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/streams")) return new Response(null, { status: 404, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  const body = (await request.json().catch(() => null)) as { place?: unknown } | null;
  const place = body?.place;
  if (typeof place !== "string" || !match(place)) return new Response(null, { status: 400, headers: noStore });
  const answer = await linkChannel(locals.root, locals.viewer, place);
  if ("problem" in answer)
    return Response.json(answer, {
      status: answer.problem === "age" ? 403 : answer.problem === "linked" ? 409 : 503,
      headers: noStore,
    });
  return Response.json({ go: answer.go.href }, { headers: noStore });
};
