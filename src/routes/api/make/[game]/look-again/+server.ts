import { createChecks } from "../../../../../features/checks/checks.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerRequest, noStore } from "../maker.server.ts";

/** A maker asks a person to look at a game our AI sent back. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  return makerRequest(params.game, viewer.userId, async () => createChecks(locals.root).askAgain(viewer.userId, params.game, (await bodyOf(request)).why));
};
