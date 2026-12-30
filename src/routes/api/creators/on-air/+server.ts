import { gate, onAir } from "../../../../features/creators/creators.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  if (!gate(locals.root, "/api/creators/on-air")) return new Response(null, { status: 404, headers: privately });
  if (!locals.viewer) return new Response(null, { status: 401, headers: privately });
  const body = (await request.json().catch(() => null)) as { session?: unknown; token?: unknown } | null;
  const { session, token } = body ?? {};
  if (
    typeof session !== "string" ||
    !session ||
    session.includes("\0") ||
    typeof token !== "string" ||
    session.length + token.length > 1000
  )
    return new Response(null, { status: 400, headers: privately });
  const result = await onAir(locals.root, locals.viewer.userId, { session, token });
  return new Response(null, { status: result === "no" ? 403 : 204, headers: privately });
});
