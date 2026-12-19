import type { RequestHandler } from "./$types";
import { empty, noStore, respond } from "../../../../features/actions/actions.ts";
import { markSeen } from "../../../../features/sends/sends.ts";

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return empty(401);
  return respond(await markSeen(locals.viewer.userId));
};
