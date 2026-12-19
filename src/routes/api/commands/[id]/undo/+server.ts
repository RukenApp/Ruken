import type { RequestHandler } from "./$types";
import { empty, noStore, commandId, respond, undoCommand } from "../../../../../features/actions/actions.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (!commandId.test(params.id)) return empty(404);
  return respond(await undoCommand(viewer.userId, params.id));
};
