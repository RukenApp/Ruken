import type { RequestHandler } from "./$types";
import { empty, commandId, respond, undoCommand } from "../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ params }, viewer) => {
  if (!commandId.test(params.id)) return empty(404);
  return respond(await undoCommand(viewer, params.id));
});
