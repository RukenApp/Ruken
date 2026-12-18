import { json, type RequestHandler } from "@sveltejs/kit";
import { membershipOf } from "../../../../features/membership/membership.ts";

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  const body = await request.json().catch(() => null);
  const result = await membershipOf(locals.root).checkout(locals.viewer.userId, body);
  if (!result) return new Response(null, { status: 400 });
  return json(result, { status: result.ok ? 200 : result.reason === "unavailable" ? 503 : 422 });
};
