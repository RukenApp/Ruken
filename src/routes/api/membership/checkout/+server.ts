import { json, type RequestHandler } from "@sveltejs/kit";
import { membershipOf } from "../../../../features/membership/membership.ts";

const noStore = { "cache-control": "private, no-store" };

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  const body = await request.json().catch(() => null);
  const result = await membershipOf(locals.root).joinBeta(locals.viewer.userId, body);
  if (!result) return new Response(null, { status: 400, headers: noStore });
  return json(result, { status: result.ok ? 200 : 503, headers: noStore });
};
